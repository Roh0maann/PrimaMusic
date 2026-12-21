const mongoose = require('mongoose');
const { env } = require('./env');
const { seedDefaults } = require('../seed');

let mongod = null;

async function connectDB() {
  try {
    let uri = env.mongoUri;

    if (env.useMemoryDb) {
      const { MongoMemoryServer } = require('mongodb-memory-server');
      console.log('[DB] Starting in-memory MongoDB...');
      mongod = await MongoMemoryServer.create({
        instance: { launchTimeout: 120000 },
      });
      uri = mongod.getUri();
      console.log('[DB] In-memory MongoDB started');
    }

    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
      runtimeAdapters: { os: require('os') },
    });

    console.log(`[DB] MongoDB Connected: ${conn.connection.host}`);

    if (mongod) {
      await seedDefaults({ includeDemoStudent: true });
    }

    return conn;
  } catch (error) {
    console.error(`[DB] Connection error: ${error.message}`);
    process.exit(1);
  }
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
    mongod = null;
  }
}

module.exports = { connectDB, disconnectDB };
