const mongoose = require('mongoose');

const playbackHistorySchema = new mongoose.Schema(
  {
    track_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Track', required: true },
    requested_by_user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    requested_by_guest: { type: String, default: null },
    started_at: { type: Date, required: true, default: Date.now },
    finished_at: { type: Date, default: null },
    status: {
      type: String,
      enum: ['PLAYED', 'SKIPPED', 'FAILED'],
      required: true,
    },
  },
  {
    collection: 'playback_history',
  }
);

playbackHistorySchema.index({ track_id: 1, finished_at: -1 });
playbackHistorySchema.index({ started_at: -1 });

module.exports = mongoose.model('PlaybackHistory', playbackHistorySchema);
