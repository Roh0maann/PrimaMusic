const mongoose = require('mongoose');

const blacklistSchema = new mongoose.Schema({
  type: { type: String, enum: ['TRACK', 'ARTIST', 'KEYWORD'], required: true },
  reference_id: { type: String, default: null }, // e.g., track_id from provider, or just text for artist/keyword
  name: { type: String, required: true }, // name of track, artist, or keyword text
  reason: { type: String },
  created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: false }
});

module.exports = mongoose.model('Blacklist', blacklistSchema);
