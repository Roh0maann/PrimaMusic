const mongoose = require('mongoose');

const settingSchema = new mongoose.Schema({
  request_limit: { type: Number, default: 2 },
  cooldown_duration: { type: Number, default: 30 }, // in minutes
  recently_played_duration: { type: Number, default: 120 }, // in minutes
  max_track_duration: { type: Number, default: 420000 }, // 7 minutes in milliseconds
  moderation_mode: { type: String, enum: ['STRICT', 'HYBRID', 'AUTO'], default: 'HYBRID' },
  explicit_policy: { type: String, enum: ['ALLOW', 'MANUAL_REVIEW', 'AUTO_REJECT'], default: 'MANUAL_REVIEW' }
});

// Since settings is typically a single document, we can enforce a single document structure
module.exports = mongoose.model('Setting', settingSchema);
