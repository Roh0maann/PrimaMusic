const mongoose = require('mongoose');

const RecommendationMusicSchema = new mongoose.Schema(
  {
    track_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Track', required: true },
    requested_by_user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    requested_by_guest: { type: String, default: null },
    started_at: { type: Date, required: true, default: Date.now },
    finished_at: { type: Date, default: null },
  },
  {
    collection: 'Recomendation_Music',
  }
);

RecommendationMusicSchema.virtual('name').get(function () {
  return 'RecommendationMusic';
});

module.exports = mongoose.model('RecommendationMusic', RecommendationMusicSchema);