const PlaybackHistory = require('../models/PlaybackHistory');
const Blacklist = require('../models/Blacklist');

/**
 * Aggregate most-played tracks from PlaybackHistory (PLAYED only),
 * excluding blacklisted videos/channels and non-embeddable tracks.
 */
async function getTopRecommendations({ limit = 10, days = 30 } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 10, 1), 50);
  const safeDays = Math.min(Math.max(Number(days) || 30, 1), 365);
  const cutoffDate = new Date(Date.now() - safeDays * 24 * 60 * 60 * 1000);

  const blacklisted = await Blacklist.find({ type: { $in: ['VIDEO', 'CHANNEL'] } })
    .select('type reference_id name')
    .lean();

  const blockedVideoIds = blacklisted
    .filter((b) => b.type === 'VIDEO' && b.reference_id)
    .map((b) => b.reference_id);
  const blockedChannels = blacklisted
    .filter((b) => b.type === 'CHANNEL' && b.name)
    .map((b) => b.name.toLowerCase());

  const pipeline = [
    {
      $match: {
        status: 'PLAYED',
        started_at: { $gte: cutoffDate },
      },
    },
    {
      $group: {
        _id: '$track_id',
        play_count: { $sum: 1 },
        last_played_at: { $max: '$started_at' },
      },
    },
    {
      $sort: {
        play_count: -1,
        last_played_at: -1,
      },
    },
    {
      $lookup: {
        from: 'tracks',
        localField: '_id',
        foreignField: '_id',
        as: 'track',
      },
    },
    { $unwind: '$track' },
    {
      $match: {
        'track.embeddable': true,
        ...(blockedVideoIds.length > 0 ? { 'track.video_id': { $nin: blockedVideoIds } } : {}),
      },
    },
    ...(blockedChannels.length > 0
      ? [
          {
            $match: {
              $expr: {
                $not: {
                  $in: [{ $toLower: '$track.channel' }, blockedChannels],
                },
              },
            },
          },
        ]
      : []),
    { $limit: safeLimit },
    {
      $project: {
        _id: 0,
        track_id: '$_id',
        video_id: '$track.video_id',
        title: '$track.title',
        channel: '$track.channel',
        thumbnail: '$track.thumbnail',
        duration: '$track.duration',
        play_count: 1,
        last_played_at: 1,
      },
    },
  ];

  return PlaybackHistory.aggregate(pipeline);
}

module.exports = { getTopRecommendations };
