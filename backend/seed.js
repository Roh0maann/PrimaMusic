const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const dotenv = require('dotenv');
const User = require('./src/models/User');
const Setting = require('./src/models/Setting');

dotenv.config();

const seedDatabase = async () => {
  try {
    const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/campus_music_db';
    await mongoose.connect(uri);
    console.log('[Seed] Connected to MongoDB');

    const passwordHash = await bcrypt.hash(process.env.SEED_DEFAULT_PASSWORD || 'password123', 12);

    // Upsert default Admin & Student without destroying existing operational data unless empty
    const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@campus.ac.id';
    const studentEmail = process.env.SEED_STUDENT_EMAIL || 'student@campus.ac.id';

    await User.findOneAndUpdate(
      { email: adminEmail },
      {
        name: 'Admin Kampus',
        email: adminEmail,
        student_id: null,
        password: passwordHash,
        role: 'ADMIN',
        status: 'ACTIVE',
      },
      { upsert: true, returnDocument: 'after' }
    );

    await User.findOneAndUpdate(
      { email: studentEmail },
      {
        name: 'Mahasiswa Demo',
        email: studentEmail,
        student_id: '2401020100',
        password: passwordHash,
        role: 'STUDENT',
        status: 'ACTIVE',
      },
      { upsert: true, returnDocument: 'after' }
    );

    // Ensure at least one Setting document exists
    const settingCount = await Setting.countDocuments();
    if (settingCount === 0) {
      await Setting.create({});
    }

    console.log('[Seed] Seeded v2.0 accounts & settings successfully:');
    console.log(`       Admin   : ${adminEmail}`);
    console.log(`       Student : ${studentEmail}`);
    process.exit(0);
  } catch (error) {
    console.error('[Seed] Error seeding data:', error);
    process.exit(1);
  }
};

seedDatabase();
