const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongod = null;

const seedDemoData = async () => {
  try {
    const bcrypt = require('bcrypt');
    const User = require('../models/User');
    const Setting = require('../models/Setting');

    const userCount = await User.countDocuments();
    if (userCount === 0) {
      const hash = await bcrypt.hash('password123', 10);
      await User.insertMany([
        {
          name: 'Mahasiswa Demo',
          email: 'student@campus.ac.id',
          student_id: '2401020100',
          password: hash,
          role: 'STUDENT',
          status: 'ACTIVE',
        },
        {
          name: 'Admin Kampus',
          email: 'admin@campus.ac.id',
          student_id: null,
          password: hash,
          role: 'ADMIN',
          status: 'ACTIVE',
        },
      ]);
      console.log('[DB] Demo users seeded:');
      console.log('     student@campus.ac.id / password123 -> STUDENT');
      console.log('     admin@campus.ac.id   / password123 -> ADMIN');
    }

    const settingCount = await Setting.countDocuments();
    if (settingCount === 0) {
      await Setting.create({});
    }
  } catch (err) {
    console.error('[DB] Seed error:', err.message);
  }
};

const connectDB = async () => {
  try {
    let uri = process.env.MONGO_URI;

    if (process.env.USE_MEMORY_DB === 'true') {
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

    console.log(`MongoDB Connected: ${conn.connection.host}`);

    if (mongod) {
      await seedDemoData();
    }
  } catch (error) {
    console.error(`[DB] Connection error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
