const mongoose = require('mongoose');

const YOUTUBE_VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

const trackSchema = new mongoose.Schema(
  {
    video_id: {
      type: String,
      required: true,
      unique: true,
      match: [YOUTUBE_VIDEO_ID_REGEX, 'Invalid YouTube video_id format.'],
    },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    channel: { type: String, required: true, trim: true, maxlength: 80 },
    thumbnail: { type: String, default: '' },
    duration: { type: Number, required: true, min: 0 },
    embeddable: { type: Boolean, default: true },
    age_limit: { type: Number, default: 0, min: 0 },
    provider: { type: String, enum: ['youtube'], default: 'youtube' },
    fetched_at: { type: Date, default: Date.now },
  },
  {
    collection: 'tracks',
  }
);

module.exports = mongoose.model('Track', trackSchema);
