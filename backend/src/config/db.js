const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongod = null;

const connectDB = async () => {
  try {
    let uri = process.env.MONGO_URI;

    // In development, use in-memory MongoDB to avoid Atlas connection issues
    if (process.env.USE_MEMORY_DB === 'true') {
      console.log('[DB] Starting in-memory MongoDB...');
      mongod = await MongoMemoryServer.create();
      uri = mongod.getUri();
      console.log('[DB] In-memory MongoDB started at:', uri);
    }

    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
    });

    console.log(`MongoDB Connected: ${conn.connection.host}`);

    // Auto-seed demo users when using memory DB
    if (mongod) {
      await seedDemoData();
    }
  } catch (error) {
    console.error(`[DB] Connection error: ${error.message}`);
    process.exit(1);
  }
};

const seedDemoData = async () => {
  try {
    const bcrypt = require('bcrypt');
    const User = require('../models/User');
    const Setting = require('../models/Setting');

    const count = await User.countDocuments();
    if (count > 0) return; // already seeded

    const hash = await bcrypt.hash('password123', 10);
    await User.insertMany([
      { name: 'Mahasiswa', email: 'student@campus.ac.id', student_id: '123456789', password: hash, role: 'STUDENT' },
      { name: 'Studio Operator', email: 'operator@campus.ac.id', password: hash, role: 'OPERATOR' },
    ]);

    await Setting.create({});

    console.log('[DB] Demo users seeded:');
    console.log('     student@campus.ac.id   / password123  → Student');
    console.log('     operator@campus.ac.id  / password123  → Operator (Studio Control)');
  } catch (err) {
    console.error('[DB] Seed error:', err.message);
  }
};

module.exports = connectDB;
