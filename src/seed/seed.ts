import mongoose from 'mongoose';
import { hashSync } from 'bcryptjs';
import { readFileSync } from 'fs';
import { load as yamlLoad } from 'js-yaml';

const SALT_OR_ROUNDS = 10;

interface YamlConfig {
  database: {
    mongo_url: string;
  };
}

async function seed() {
  const file = readFileSync('config/default.yml', 'utf8');
  const yamlConfig = yamlLoad(file) as YamlConfig;
  const mongoUrl = yamlConfig.database.mongo_url;

  console.log('Connecting to MongoDB...');
  await mongoose.connect(mongoUrl);
  console.log('Connected to MongoDB');

  const db = mongoose.connection.db;

  // --- Seed Admin User ---
  const usersCollection = db.collection('users');

  const adminEmail = 'admin@dialiffy.com';
  const existingAdmin = await usersCollection.findOne({ email: adminEmail });

  let adminId: mongoose.Types.ObjectId;

  if (existingAdmin) {
    console.log('Admin user already exists, skipping...');
    adminId = existingAdmin._id as mongoose.Types.ObjectId;
  } else {
    const adminData = {
      firstName: 'Admin',
      lastName: 'Dialiffy',
      email: adminEmail,
      password: hashSync('Admin@123', SALT_OR_ROUNDS),
      role: 'ADMIN',
      status: 'active',
      isEmailVerified: true,
      authProvider: 'local',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const adminResult = await usersCollection.insertOne(adminData);
    adminId = adminResult.insertedId as mongoose.Types.ObjectId;
    console.log(`Admin user created: ${adminEmail} / Admin@123`);
  }

  // --- Seed Sub Users ---
  const subUsers = [
    {
      firstName: 'John',
      lastName: 'Doe',
      email: 'john.doe@dialiffy.com',
    },
    {
      firstName: 'Jane',
      lastName: 'Smith',
      email: 'jane.smith@dialiffy.com',
    },
    {
      firstName: 'Bob',
      lastName: 'Wilson',
      email: 'bob.wilson@dialiffy.com',
    },
  ];

  const subUserIds: mongoose.Types.ObjectId[] = [];

  for (const user of subUsers) {
    const existing = await usersCollection.findOne({ email: user.email });
    if (existing) {
      console.log(`Sub user ${user.email} already exists, skipping...`);
      subUserIds.push(existing._id as mongoose.Types.ObjectId);
      continue;
    }

    const result = await usersCollection.insertOne({
      ...user,
      password: hashSync('User@123', SALT_OR_ROUNDS),
      role: 'USER',
      status: 'active',
      isEmailVerified: true,
      authProvider: 'local',
      parentAdmin: adminId,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    subUserIds.push(result.insertedId as mongoose.Types.ObjectId);
    console.log(`Sub user created: ${user.email} / User@123`);
  }

  // --- Seed Phone Numbers ---
  const phoneNumbersCollection = db.collection('phone_numbers');

  const phoneNumbers = [
    {
      number: '+14155551001',
      country: 'US',
      provider: 'Twilio',
      providerReference: 'PN_US_001',
      sipTrunkId: 'sip_trunk_001',
      monthlyCost: mongoose.Types.Decimal128.fromString('4.99'),
      setupCost: mongoose.Types.Decimal128.fromString('1.00'),
      adminId: adminId,
      userId: adminId, // belongs to admin, so userId = adminId
      status: 'available',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      number: '+14155551002',
      country: 'US',
      provider: 'Twilio',
      providerReference: 'PN_US_002',
      sipTrunkId: 'sip_trunk_001',
      monthlyCost: mongoose.Types.Decimal128.fromString('4.99'),
      setupCost: mongoose.Types.Decimal128.fromString('1.00'),
      adminId: adminId,
      userId: adminId, // belongs to admin, so userId = adminId
      status: 'available',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      number: '+442071234567',
      country: 'UK',
      provider: 'Vonage',
      providerReference: 'PN_UK_001',
      sipTrunkId: 'sip_trunk_002',
      monthlyCost: mongoose.Types.Decimal128.fromString('5.99'),
      setupCost: mongoose.Types.Decimal128.fromString('2.00'),
      adminId: adminId,
      userId: adminId, // belongs to admin, so userId = adminId
      status: 'available',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      number: '+493012345678',
      country: 'DE',
      provider: 'Telnyx',
      providerReference: 'PN_DE_001',
      sipTrunkId: 'sip_trunk_003',
      monthlyCost: mongoose.Types.Decimal128.fromString('3.99'),
      setupCost: mongoose.Types.Decimal128.fromString('0.50'),
      adminId: adminId,
      userId: subUserIds[0], // assigned to first sub-user
      status: 'assigned',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      number: '+33142681234',
      country: 'FR',
      provider: 'Twilio',
      providerReference: 'PN_FR_001',
      sipTrunkId: 'sip_trunk_001',
      monthlyCost: mongoose.Types.Decimal128.fromString('6.99'),
      setupCost: mongoose.Types.Decimal128.fromString('1.50'),
      adminId: adminId,
      userId: subUserIds[1], // assigned to second sub-user
      status: 'assigned',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  for (const phoneNumber of phoneNumbers) {
    const existing = await phoneNumbersCollection.findOne({
      number: phoneNumber.number,
    });
    if (existing) {
      console.log(`Phone number ${phoneNumber.number} already exists, skipping...`);
      continue;
    }
    await phoneNumbersCollection.insertOne(phoneNumber);
    console.log(`Phone number created: ${phoneNumber.number} (${phoneNumber.status})`);
  }

  console.log('\nSeed completed successfully!');
  console.log('\n--- Credentials ---');
  console.log('Admin: admin@dialiffy.com / Admin@123');
  console.log('Users: john.doe@dialiffy.com / User@123');
  console.log('       jane.smith@dialiffy.com / User@123');
  console.log('       bob.wilson@dialiffy.com / User@123');

  await mongoose.disconnect();
  console.log('Disconnected from MongoDB');
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
