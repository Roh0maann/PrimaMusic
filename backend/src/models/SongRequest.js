const mongoose = require('mongoose');

const songRequestSchema = new mongoose.Schema({
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  track_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Track', required: true },
  status: { 
    type: String, 
    enum: ['PENDING', 'NEEDS_REVIEW', 'APPROVED', 'QUEUED', 'PLAYING', 'PLAYED', 'REJECTED', 'SKIPPED', 'CANCELLED'],
    default: 'PENDING'
  },
  moderation_reason: { type: String, default: null }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

module.exports = mongoose.model('SongRequest', songRequestSchema);
