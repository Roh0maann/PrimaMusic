const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const dotenv = require('dotenv');
const User = require('./src/models/User');

dotenv.config();

const seedUsers = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/campus_music_db');
    console.log('Connected to MongoDB');

    // Hapus semua user lama
    await User.deleteMany();
    console.log('Cleared existing users');

    const passwordHash = await bcrypt.hash('password123', 12);

    const users = [
      {
        name: 'Mahasiswa Satu',
        email: 'student@campus.ac.id',
        student_id: '123456789',
        password: passwordHash,
        role: 'STUDENT',
      },
      {
        name: 'Operator Radio',
        email: 'operator@campus.ac.id',
        password: passwordHash,
        role: 'OPERATOR',
      },
      {
        name: 'Admin Kampus',
        email: 'admin@campus.ac.id',
        password: passwordHash,
        role: 'ADMIN',
      },
      {
        name: 'Super Admin',
        email: 'superadmin@campus.ac.id',
        password: passwordHash,
        role: 'SUPER_ADMIN',
      },
    ];

    await User.insertMany(users);
    console.log('Seeded users successfully!');
    
    process.exit(0);
  } catch (error) {
    console.error('Error seeding data:', error);
    process.exit(1);
  }
};

seedUsers();
