const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  student_id: { type: String },
  password: { type: String, required: true },
  role: { 
    type: String, 
    enum: ['STUDENT', 'OPERATOR', 'ADMIN', 'SUPER_ADMIN'],
    default: 'STUDENT'
  },
  status: { type: String, default: 'ACTIVE' }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

module.exports = mongoose.model('User', userSchema);
