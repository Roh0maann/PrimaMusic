const mongoose = require('mongoose');

const queueItemSchema = new mongoose.Schema({
  request_id: { type: mongoose.Schema.Types.ObjectId, ref: 'SongRequest', default: null },
  track_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Track', required: true },
  position: { type: Number, required: true },
  priority: { type: Number, default: 0 },
  status: { type: String, enum: ['QUEUED', 'PLAYING', 'PLAYED', 'SKIPPED'], default: 'QUEUED' }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: false }
});

module.exports = mongoose.model('QueueItem', queueItemSchema);
