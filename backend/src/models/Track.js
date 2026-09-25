const mongoose = require('mongoose');

const trackSchema = new mongoose.Schema({
  provider_track_id: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  artist: { type: String, required: true },
  album: { type: String },
  cover: { type: String },
  preview_url: { type: String },
  duration: { type: Number, required: true }, // in milliseconds or seconds
  explicit: { type: Boolean, default: false },
  provider: { type: String, default: 'Spotify' } // or YouTube, Apple Music, etc.
}, { timestamps: true });

module.exports = mongoose.model('Track', trackSchema);
