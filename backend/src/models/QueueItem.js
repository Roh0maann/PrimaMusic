const mongoose = require('mongoose');

const queueItemSchema = new mongoose.Schema(
  {
    request_id: { type: mongoose.Schema.Types.ObjectId, ref: 'SongRequest', default: null },
    track_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Track', required: true },
    position: { type: Number, required: true, min: 1 },
    priority: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['WAITING', 'PLAYING', 'PLAYED', 'SKIPPED', 'FAILED'],
      default: 'WAITING',
    },
  },
  {
    collection: 'queue_items',
    timestamps: { createdAt: 'created_at', updatedAt: false },
  }
);

queueItemSchema.index({ status: 1, position: 1 });

module.exports = mongoose.model('QueueItem', queueItemSchema);
