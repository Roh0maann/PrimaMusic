const mongoose = require('mongoose');

const playbackHistorySchema = new mongoose.Schema({
  track_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Track', required: true },
  requested_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  started_at: { type: Date, required: true, default: Date.now },
  finished_at: { type: Date },
  status: { type: String, enum: ['PLAYED', 'SKIPPED'], required: true }
});

module.exports = mongoose.model('PlaybackHistory', playbackHistorySchema);
