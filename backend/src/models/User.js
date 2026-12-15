const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    student_id: { type: String, trim: true, default: null },
    password: { type: String, required: true },
    role: {
      type: String,
      enum: ['STUDENT', 'ADMIN'],
      default: 'STUDENT',
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'SUSPENDED'],
      default: 'ACTIVE',
    },
  },
  {
    collection: 'users',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

// NIM must be unique among STUDENT accounts while allowing multiple ADMIN accounts without student_id
userSchema.index(
  { student_id: 1 },
  {
    unique: true,
    partialFilterExpression: {
      role: 'STUDENT',
      student_id: { $type: 'string' },
    },
  }
);

module.exports = mongoose.model('User', userSchema);
