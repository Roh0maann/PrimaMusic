const mongoose = require('mongoose');
const QueueItem = require('../models/QueueItem');
const SongRequest = require('../models/SongRequest');
const { logAudit } = require('../utils/auditLogger');
const { getPopulatedWaitingQueue } = require('./requestController');
const { resolveOrCreateTrackByVideoId } = require('./adminController');
const { renumberWaitingQueue } = require('../services/playbackService');
const { emitQueueUpdated, emitRequestStatus } = require('../utils/socketEvents');
const {
  isValidVideoId,
  ProviderValidationError,
  ProviderNotFoundError,
  ProviderTimeoutError,
  ProviderUpstreamError,
} = require('../providers/YouTubeProvider');

// @desc  Get active waiting queue (public)
// @route GET /api/queue
// @access Public
const getQueue = async (_req, res) => {
  try {
    const queue = await getPopulatedWaitingQueue();
    return res.status(200).json({ success: true, data: queue });
  } catch (err) {
    console.error('[queueController.getQueue]', err);
    return res.status(500).json({ success: false, message: 'Failed to load queue.' });
  }
};

// @desc  Manually add a YouTube track directly into queue (Admin)
// @route POST /api/queue
// @access Admin
const addToQueueManual = async (req, res) => {
  try {
    const { video_id, priority = 0 } = req.body || {};
    if (!isValidVideoId(video_id)) {
      return res.status(400).json({ success: false, message: 'Valid YouTube video_id is required.' });
    }

    const track = await resolveOrCreateTrackByVideoId(video_id);
    const last = await QueueItem.findOne({ status: 'WAITING' }).sort({ position: -1 }).select('position').lean();
    const nextPosition = last ? last.position + 1 : 1;

    const item = await QueueItem.create({
      request_id: null,
      track_id: track._id,
      position: nextPosition,
      priority: Number(priority) || 0,
      status: 'WAITING',
    });

    await renumberWaitingQueue();

    await logAudit({
      actor_id: req.user._id,
      actor_type: 'ADMIN',
      action: 'QUEUE_MANUAL_ADD',
      target: item._id.toString(),
      detail: { video_id: track.video_id, title: track.title },
    });

    const queue = await getPopulatedWaitingQueue();
    emitQueueUpdated(req.io, queue);

    const created = await QueueItem.findById(item._id)
      .populate('track_id', 'video_id title channel thumbnail duration embeddable age_limit provider')
      .lean();

    return res.status(201).json({ success: true, data: created });
  } catch (err) {
    if (
      err instanceof ProviderValidationError ||
      err instanceof ProviderNotFoundError ||
      err instanceof ProviderTimeoutError ||
      err instanceof ProviderUpstreamError
    ) {
      return res.status(err.statusCode).json({ success: false, message: err.message });
    }
    console.error('[queueController.addToQueueManual]', err);
    return res.status(500).json({ success: false, message: 'Failed to add track to queue.' });
  }
};

// @desc  Bulk reorder queue items (Drag & Drop)
// @route PATCH /api/queue/reorder
// @access Admin
const reorderQueue = async (req, res) => {
  try {
    const { ordered_ids } = req.body || {};
    if (!Array.isArray(ordered_ids) || ordered_ids.length === 0) {
      return res.status(400).json({ success: false, message: 'ordered_ids must be a non-empty array.' });
    }

    await Promise.all(
      ordered_ids.map((id, index) =>
        QueueItem.findOneAndUpdate({ _id: id, status: 'WAITING' }, { position: index + 1, priority: 0 })
      )
    );

    await logAudit({
      actor_id: req.user._id,
      actor_type: 'ADMIN',
      action: 'REORDER',
      target: 'queue',
      detail: { ordered_ids },
    });

    const queue = await getPopulatedWaitingQueue();
    emitQueueUpdated(req.io, queue);
    return res.status(200).json({ success: true, data: queue });
  } catch (err) {
    console.error('[queueController.reorderQueue]', err);
    return res.status(500).json({ success: false, message: 'Failed to reorder queue.' });
  }
};

// @desc  Update a single queue item (position, priority, status, or action: play_next/move_up/move_down)
// @route PATCH /api/queue/:id
// @access Admin
const updateQueueItem = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Queue item not found.' });
    }

    const item = await QueueItem.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Queue item not found.' });
    }

    const { position, priority, status, action } = req.body || {};
    const waiting = await QueueItem.find({ status: 'WAITING' }).sort({
      priority: -1,
      position: 1,
      created_at: 1,
    });

    if (action === 'play_next' || action === 'move_up' || action === 'move_down' || position !== undefined) {
      const idx = waiting.findIndex((w) => String(w._id) === String(item._id));
      if (idx === -1) {
        return res.status(400).json({ success: false, message: 'Only WAITING items can be reordered.' });
      }

      const reordered = [...waiting];
      const [removed] = reordered.splice(idx, 1);

      let targetIdx = idx;
      if (action === 'play_next') targetIdx = 0;
      else if (action === 'move_up') targetIdx = Math.max(0, idx - 1);
      else if (action === 'move_down') targetIdx = Math.min(reordered.length, idx + 1);
      else if (position !== undefined) {
        const posNum = Number(position);
        if (!Number.isFinite(posNum) || posNum < 1) {
          return res.status(400).json({ success: false, message: 'Position must be >= 1.' });
        }
        targetIdx = Math.min(reordered.length, Math.max(0, Math.floor(posNum) - 1));
      }

      reordered.splice(targetIdx, 0, removed);
      await Promise.all(
        reordered.map((w, i) => QueueItem.findByIdAndUpdate(w._id, { position: i + 1, priority: 0 }))
      );
    }

    if (priority !== undefined) {
      await QueueItem.findByIdAndUpdate(item._id, { priority: Number(priority) || 0 });
    }

    if (status !== undefined) {
      if (!['WAITING', 'PLAYING', 'PLAYED', 'SKIPPED', 'FAILED'].includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid queue item status.' });
      }
      await QueueItem.findByIdAndUpdate(item._id, { status });
    }

    await logAudit({
      actor_id: req.user._id,
      actor_type: 'ADMIN',
      action: 'REORDER',
      target: item._id.toString(),
      detail: { action, position, priority, status },
    });

    const queue = await getPopulatedWaitingQueue();
    emitQueueUpdated(req.io, queue);
    return res.status(200).json({ success: true, data: queue });
  } catch (err) {
    console.error('[queueController.updateQueueItem]', err);
    return res.status(500).json({ success: false, message: 'Failed to update queue item.' });
  }
};

// @desc  Remove item from queue
// @route DELETE /api/queue/:id
// @access Admin
const removeFromQueue = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Queue item not found.' });
    }

    const item = await QueueItem.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Queue item not found.' });
    }

    const linkedReqId = item.request_id;
    await item.deleteOne();
    await renumberWaitingQueue();

    if (linkedReqId) {
      const updatedReq = await SongRequest.findByIdAndUpdate(
        linkedReqId,
        { status: 'SKIPPED', moderation_reason: 'Dihapus dari antrean oleh Admin.' },
        { returnDocument: 'after' }
      );
      if (updatedReq) {
        emitRequestStatus(req.io, {
          request_id: updatedReq._id,
          status: updatedReq.status,
          moderation_reason: updatedReq.moderation_reason,
          user_id: updatedReq.user_id,
          guest_id: updatedReq.guest_id,
        });
      }
    }

    await logAudit({
      actor_id: req.user._id,
      actor_type: 'ADMIN',
      action: 'QUEUE_REMOVE',
      target: req.params.id,
    });

    const queue = await getPopulatedWaitingQueue();
    emitQueueUpdated(req.io, queue);
    return res.status(200).json({ success: true, data: queue });
  } catch (err) {
    console.error('[queueController.removeFromQueue]', err);
    return res.status(500).json({ success: false, message: 'Failed to remove item from queue.' });
  }
};

module.exports = {
  getQueue,
  addToQueueManual,
  reorderQueue,
  updateQueueItem,
  removeFromQueue,
};
