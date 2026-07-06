import 'reflect-metadata';
import * as mongoose from 'mongoose';
import { readFileSync } from 'fs';
import { load as yamlLoad } from 'js-yaml';

interface YamlConfig {
  database: {
    mongo_url: string;
  };
}

async function main() {
  const file = readFileSync('config/default.yml', 'utf8');
  const yamlConfig = yamlLoad(file) as YamlConfig;
  const uri = yamlConfig.database.mongo_url;

  await mongoose.connect(uri);
  const db = mongoose.connection.db;

  console.log('Bumping tokenVersion on all users...');
  const versionRes = await db.collection('users').updateMany(
    {},
    { $set: { tokenVersion: 1 } },
  );
  console.log(`tokenVersion set on ${versionRes.modifiedCount} users`);

  console.log('Revoking all userrefreshtokens...');
  const tokenRes = await db.collection('userrefreshtokens').updateMany(
    { isRevoked: { $ne: true } },
    { $set: { isRevoked: true } },
  );
  console.log(`Revoked ${tokenRes.modifiedCount} refresh tokens`);

  await mongoose.disconnect();
  console.log('Cutover complete.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
