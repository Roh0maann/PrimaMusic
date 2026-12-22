const Track = require('../models/Track');
const { getYtdlpService, isValidVideoId } = require('../services/ytdlp.service');
const { getTopRecommendations } = require('../services/recommendation.service');
const AppError = require('../utils/appError');
const asyncHandler = require('../utils/asyncHandler');

const searchMusic = asyncHandler(async (req, res) => {
  const { q, limit } = req.query;
  const { results, cached } = await getYtdlpService().search(q, limit);
  return res.status(200).json({
    success: true,
    cached,
    count: results.length,
    data: results,
  });
});

const getMusicById = asyncHandler(async (req, res) => {
  const { videoId } = req.params;
  if (!isValidVideoId(videoId)) {
    throw new AppError(404, 'Track not found.');
  }

  const existing = await Track.findOne({ video_id: videoId }).lean();
  if (existing) {
    return res.status(200).json({ success: true, data: existing });
  }

  const meta = await getYtdlpService().getTrackMetadata(videoId);
  if (meta.is_unavailable) {
    throw new AppError(404, 'Track not found or unavailable.');
  }

  const track = await Track.findOneAndUpdate(
    { video_id: meta.video_id },
    {
      video_id: meta.video_id,
      title: meta.title,
      channel: meta.channel,
      thumbnail: meta.thumbnail,
      duration: meta.duration,
      embeddable: meta.embeddable,
      age_limit: meta.age_limit,
      provider: 'youtube',
      fetched_at: new Date(),
    },
    { upsert: true, returnDocument: 'after' }
  ).lean();

  return res.status(200).json({ success: true, data: track });
});

const getRecommendations = asyncHandler(async (req, res) => {
  const { limit, days } = req.query;
  const data = await getTopRecommendations({ limit, days });
  return res.status(200).json({
    success: true,
    count: data.length,
    data,
  });
});

module.exports = { searchMusic, getMusicById, getRecommendations };
