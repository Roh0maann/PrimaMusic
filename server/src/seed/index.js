const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const { loadEnv, env } = require('../config/env');
const User = require('../models/User');
const Setting = require('../models/Setting');

/**
 * Seed initial ADMIN account and default Setting document.
 * Optionally seeds a demo STUDENT account when includeDemoStudent is true.
 */
async function seedDefaults({ includeDemoStudent = false } = {}) {
  const defaultPassword = process.env.SEED_DEFAULT_PASSWORD || 'password123';
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@campus.ac.id').trim().toLowerCase();
  const studentEmail = (process.env.SEED_STUDENT_EMAIL || 'student@campus.ac.id').trim().toLowerCase();

  const existingAdmin = await User.findOne({ email: adminEmail });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(defaultPassword, 12);
    await User.create({
      name: 'Admin Kampus',
      email: adminEmail,
      student_id: null,
      password: passwordHash,
      role: 'ADMIN',
      status: 'ACTIVE',
    });
    console.log(`[Seed] Admin created: ${adminEmail}`);
  }

  if (includeDemoStudent) {
    const existingStudent = await User.findOne({ email: studentEmail });
    if (!existingStudent) {
      const passwordHash = await bcrypt.hash(defaultPassword, 12);
      await User.create({
        name: 'Mahasiswa Demo',
        email: studentEmail,
        student_id: '2401020100',
        password: passwordHash,
        role: 'STUDENT',
        status: 'ACTIVE',
      });
      console.log(`[Seed] Demo student created: ${studentEmail}`);
    }
  }

  const settingCount = await Setting.countDocuments();
  if (settingCount === 0) {
    await Setting.create({});
    console.log('[Seed] Default settings created');
  }
}

if (require.main === module) {
  loadEnv();
  (async () => {
    try {
      await mongoose.connect(env.mongoUri, {
        runtimeAdapters: { os: require('os') },
      });
      console.log('[Seed] Connected to MongoDB');
      await seedDefaults({
        includeDemoStudent: process.env.SEED_INCLUDE_STUDENT !== 'false',
      });
      console.log('[Seed] Done.');
      process.exit(0);
    } catch (error) {
      console.error('[Seed] Failed:', error);
      process.exit(1);
    }
  })();
}

module.exports = { seedDefaults };
