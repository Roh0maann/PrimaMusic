const Track = require('../models/Track');
const {
  getMusicProvider,
  isValidVideoId,
  ProviderValidationError,
  ProviderNotFoundError,
  ProviderTimeoutError,
  ProviderUpstreamError,
} = require('../providers/YouTubeProvider');

function handleProviderError(res, err) {
  if (
    err instanceof ProviderValidationError ||
    err instanceof ProviderNotFoundError ||
    err instanceof ProviderTimeoutError ||
    err instanceof ProviderUpstreamError
  ) {
    return res.status(err.statusCode).json({ success: false, message: err.message });
  }
  console.error('[musicController]', err);
  return res.status(502).json({
    success: false,
    message: 'Music provider error. Please try again later.',
  });
}

// @desc  Search songs via YouTube (yt-dlp with TTL cache)
// @route GET /api/music/search?q=<query>
// @access Public
const searchMusic = async (req, res) => {
  try {
    const { q, limit } = req.query;
    const provider = getMusicProvider();
    const { results, cached } = await provider.search(q, limit);

    return res.status(200).json({
      success: true,
      cached,
      count: results.length,
      data: results,
    });
  } catch (err) {
    return handleProviderError(res, err);
  }
};

// @desc  Get full track metadata by YouTube videoId
// @route GET /api/music/:videoId
// @access Public
const getMusicById = async (req, res) => {
  try {
    const { videoId } = req.params;
    if (!isValidVideoId(videoId)) {
      return res.status(404).json({ success: false, message: 'Track not found.' });
    }

    const existing = await Track.findOne({ video_id: videoId }).lean();
    if (existing) {
      return res.status(200).json({ success: true, data: existing });
    }

    const provider = getMusicProvider();
    const meta = await provider.getTrackMetadata(videoId);

    if (meta.is_unavailable) {
      return res.status(404).json({ success: false, message: 'Track not found or unavailable.' });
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
  } catch (err) {
    return handleProviderError(res, err);
  }
};

module.exports = { searchMusic, getMusicById };
