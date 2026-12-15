const mongoose = require('mongoose');

const songRequestSchema = new mongoose.Schema(
  {
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    guest_id: { type: String, default: null },
    track_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Track', required: true },
    status: {
      type: String,
      enum: [
        'PENDING',
        'NEEDS_REVIEW',
        'APPROVED',
        'QUEUED',
        'PLAYING',
        'PLAYED',
        'REJECTED',
        'SKIPPED',
        'CANCELLED',
      ],
      default: 'PENDING',
    },
    moderation_reason: { type: String, default: null },
  },
  {
    collection: 'song_requests',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

songRequestSchema.index({ user_id: 1, created_at: -1 });
songRequestSchema.index({ guest_id: 1, created_at: -1 });
songRequestSchema.index({ status: 1, created_at: 1 });
songRequestSchema.index({ track_id: 1, status: 1 });

module.exports = mongoose.model('SongRequest', songRequestSchema);
