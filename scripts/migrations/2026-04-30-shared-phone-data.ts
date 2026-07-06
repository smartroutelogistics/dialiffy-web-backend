import 'reflect-metadata';
import * as mongoose from 'mongoose';
import { readFileSync } from 'fs';
import { load as yamlLoad } from 'js-yaml';

interface YamlConfig {
  database: {
    mongo_url: string;
  };
}

interface ContactDoc {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  adminId: mongoose.Types.ObjectId;
  phoneNumberId?: mongoose.Types.ObjectId | null;
  phoneNumber: string;
  createdAt: Date;
}

interface UserDoc {
  _id: mongoose.Types.ObjectId;
  phoneNumber?: mongoose.Types.ObjectId | null;
}

interface PhoneNumberDoc {
  _id: mongoose.Types.ObjectId;
  adminId: mongoose.Types.ObjectId;
}

interface DedupGroup {
  _id: { phoneNumberId: mongoose.Types.ObjectId; phoneNumber: string };
  ids: mongoose.Types.ObjectId[];
  userIds: mongoose.Types.ObjectId[];
  createdAts: Date[];
}

async function main() {
  const file = readFileSync('config/default.yml', 'utf8');
  const yamlConfig = yamlLoad(file) as YamlConfig;
  const uri = yamlConfig.database.mongo_url;

  await mongoose.connect(uri);
  const db = mongoose.connection.db;
  const contacts = db.collection<ContactDoc>('contacts');
  const users = db.collection<UserDoc>('users');
  const phoneNumbers = db.collection<PhoneNumberDoc>('phonenumbers');
  const audit = db.collection('migration_contact_dedup_audit');

  console.log('Step 1: backfill phoneNumberId on contacts');
  let backfilled = 0;
  let orphaned = 0;
  const cursor = contacts.find({
    $or: [{ phoneNumberId: null }, { phoneNumberId: { $exists: false } }],
  });
  while (await cursor.hasNext()) {
    const contact = (await cursor.next()) as ContactDoc;
    const owner = await users.findOne(
      { _id: contact.userId },
      { projection: { phoneNumber: 1 } },
    );
    if (owner?.phoneNumber) {
      await contacts.updateOne(
        { _id: contact._id },
        { $set: { phoneNumberId: owner.phoneNumber } },
      );
      backfilled++;
    } else {
      orphaned++;
    }
  }
  console.log(`backfilled=${backfilled} orphaned=${orphaned}`);

  console.log('Step 2: dedup contacts within each phone number');
  const groups = (await contacts
    .aggregate([
      { $match: { phoneNumberId: { $type: 'objectId' } } },
      {
        $group: {
          _id: { phoneNumberId: '$phoneNumberId', phoneNumber: '$phoneNumber' },
          ids: { $push: '$_id' },
          userIds: { $push: '$userId' },
          createdAts: { $push: '$createdAt' },
        },
      },
      { $match: { 'ids.1': { $exists: true } } },
    ])
    .toArray()) as DedupGroup[];

  const runAt = new Date();
  let dedupGroups = 0;
  let dedupRemoved = 0;
  for (const g of groups) {
    const phoneNumberId = g._id.phoneNumberId;
    const externalPhone = g._id.phoneNumber;
    const phoneNumberDoc = await phoneNumbers.findOne(
      { _id: phoneNumberId },
      { projection: { adminId: 1 } },
    );
    const adminIdStr = phoneNumberDoc?.adminId?.toString();

    const items = g.ids.map((id, i) => ({
      _id: id,
      userId: g.userIds[i],
      createdAt: g.createdAts[i],
    }));

    const adminOwned = items.find((it) => it.userId.toString() === adminIdStr);
    const winner =
      adminOwned ??
      items
        .slice()
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())[0];
    const losers = items.filter(
      (it) => it._id.toString() !== winner._id.toString(),
    );

    await contacts.deleteMany({
      _id: { $in: losers.map((l) => l._id) },
    });
    await audit.insertOne({
      phoneNumberId,
      externalPhone,
      kept: winner._id,
      removed: losers.map((l) => l._id),
      runAt,
    });
    dedupGroups++;
    dedupRemoved += losers.length;
  }
  console.log(`dedupGroups=${dedupGroups} dedupRemoved=${dedupRemoved}`);

  console.log('Step 3: ensure indexes');
  await contacts.createIndex(
    { phoneNumberId: 1, phoneNumber: 1 },
    {
      unique: true,
      partialFilterExpression: { phoneNumberId: { $type: 'objectId' } },
    },
  );
  await contacts.createIndex({ phoneNumberId: 1, createdAt: -1 });

  await mongoose.disconnect();
  console.log('Migration complete.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
