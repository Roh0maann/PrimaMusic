const QueueItem = require('../models/QueueItem');
const SongRequest = require('../models/SongRequest');
const { emitQueueUpdated, emitNowPlayingChanged } = require('../utils/socketEvents');

// Helper to get full populated queue
const getPopulatedQueue = () =>
  QueueItem.find({ status: 'QUEUED' })
    .populate('track_id', 'title artist album cover duration')
    .populate({ path: 'request_id', populate: { path: 'user_id', select: 'name student_id' } })
    .sort({ position: 1 })
    .lean();

// @desc  Get current queue
// @route GET /api/queue
// @access Private
const getQueue = async (req, res) => {
  try {
    const queue = await getPopulatedQueue();
    return res.status(200).json({ success: true, data: queue });
  } catch (err) {
    console.error('[queueController.getQueue]', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// @desc  Reorder queue items (drag & drop override)
// @route PATCH /api/queue/reorder
// @access Private (ADMIN, SUPER_ADMIN)
const reorderQueue = async (req, res) => {
  try {
    const { ordered_ids } = req.body; // array of QueueItem _id strings in desired order

    if (!Array.isArray(ordered_ids) || ordered_ids.length === 0) {
      return res.status(400).json({ success: false, message: 'ordered_ids must be a non-empty array.' });
    }

    const updates = ordered_ids.map((id, index) =>
      QueueItem.findByIdAndUpdate(id, { position: index + 1 })
    );
    await Promise.all(updates);

    const queue = await getPopulatedQueue();
    emitQueueUpdated(req.io, queue);

    return res.status(200).json({ success: true, data: queue });
  } catch (err) {
    console.error('[queueController.reorderQueue]', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// @desc  Remove an item from queue
// @route DELETE /api/queue/:id
// @access Private (ADMIN, SUPER_ADMIN)
const removeFromQueue = async (req, res) => {
  try {
    const item = await QueueItem.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Queue item not found.' });
    }

    await item.deleteOne();

    // Reorder remaining items
    const remaining = await QueueItem.find({ status: 'QUEUED' }).sort({ position: 1 });
    const updates = remaining.map((qi, index) =>
      QueueItem.findByIdAndUpdate(qi._id, { position: index + 1 })
    );
    await Promise.all(updates);

    const queue = await getPopulatedQueue();
    emitQueueUpdated(req.io, queue);

    return res.status(200).json({ success: true, data: queue });
  } catch (err) {
    console.error('[queueController.removeFromQueue]', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// ─── Playback Controls (Operator) ─────────────────────────────────────────────

// @desc  Play / Resume — set first queued item to PLAYING
// @route POST /api/queue/play
// @access Private (OPERATOR, ADMIN, SUPER_ADMIN)
const play = async (req, res) => {
  try {
    const nowPlaying = await QueueItem.findOne({ status: 'PLAYING' }).populate('track_id');

    if (nowPlaying) {
      emitNowPlayingChanged(req.io, { track: nowPlaying.track_id, status: 'PLAYING' });
      return res.status(200).json({ success: true, data: nowPlaying, message: 'Already playing.' });
    }

    const next = await QueueItem.findOne({ status: 'QUEUED' }).sort({ position: 1 }).populate('track_id');
    if (!next) {
      return res.status(404).json({ success: false, message: 'Queue is empty.' });
    }

    next.status = 'PLAYING';
    await next.save();

    if (next.request_id) {
      await SongRequest.findByIdAndUpdate(next.request_id, { status: 'PLAYING' });
    }

    emitNowPlayingChanged(req.io, { track: next.track_id, status: 'PLAYING' });

    const queue = await getPopulatedQueue();
    emitQueueUpdated(req.io, queue);

    return res.status(200).json({ success: true, data: next });
  } catch (err) {
    console.error('[queueController.play]', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// @desc  Pause current playback
// @route POST /api/queue/pause
// @access Private (OPERATOR, ADMIN, SUPER_ADMIN)
const pause = async (req, res) => {
  try {
    const nowPlaying = await QueueItem.findOne({ status: 'PLAYING' }).populate('track_id');
    if (!nowPlaying) {
      return res.status(404).json({ success: false, message: 'Nothing is currently playing.' });
    }

    emitNowPlayingChanged(req.io, { track: nowPlaying.track_id, status: 'PAUSED' });

    return res.status(200).json({ success: true, message: 'Paused.' });
  } catch (err) {
    console.error('[queueController.pause]', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// @desc  Skip current song — mark as SKIPPED, play next
// @route POST /api/queue/skip
// @access Private (OPERATOR, ADMIN, SUPER_ADMIN)
const skip = async (req, res) => {
  try {
    const nowPlaying = await QueueItem.findOne({ status: 'PLAYING' });
    if (!nowPlaying) {
      return res.status(404).json({ success: false, message: 'Nothing is currently playing.' });
    }

    nowPlaying.status = 'SKIPPED';
    await nowPlaying.save();
    if (nowPlaying.request_id) {
      await SongRequest.findByIdAndUpdate(nowPlaying.request_id, { status: 'SKIPPED' });
    }

    // Play next
    const next = await QueueItem.findOne({ status: 'QUEUED' }).sort({ position: 1 }).populate('track_id');
    if (next) {
      next.status = 'PLAYING';
      await next.save();
      if (next.request_id) {
        await SongRequest.findByIdAndUpdate(next.request_id, { status: 'PLAYING' });
      }
      emitNowPlayingChanged(req.io, { track: next.track_id, status: 'PLAYING' });
    } else {
      emitNowPlayingChanged(req.io, { track: null, status: 'IDLE' });
    }

    const queue = await getPopulatedQueue();
    emitQueueUpdated(req.io, queue);

    return res.status(200).json({ success: true, data: next || null });
  } catch (err) {
    console.error('[queueController.skip]', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// @desc  Get currently playing item
// @route GET /api/queue/now-playing
// @access Public
const getNowPlaying = async (req, res) => {
  try {
    const nowPlaying = await QueueItem.findOne({ status: 'PLAYING' })
      .populate('track_id', 'title artist album cover duration')
      .lean();

    return res.status(200).json({ success: true, data: nowPlaying || null });
  } catch (err) {
    console.error('[queueController.getNowPlaying]', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

module.exports = { getQueue, reorderQueue, removeFromQueue, play, pause, skip, getNowPlaying };
