const mongoose = require('mongoose');
const SongRequest = require('../models/SongRequest');
const QueueItem = require('../models/QueueItem');
const { getWitaDateString } = require('../utils/witaTime');
const { logAudit } = require('../utils/auditLogger');
const {
  getActiveSettings,
  computeQuotaStatus,
  validateAndPrepareSongRequest,
} = require('../services/requestValidationService');
const {
  emitQueueUpdated,
  emitRequestStatus,
  emitAdminRequests,
} = require('../utils/socketEvents');

async function getPopulatedWaitingQueue() {
  return QueueItem.find({ status: 'WAITING' })
    .populate('track_id', 'video_id title channel thumbnail duration embeddable age_limit provider')
    .populate({
      path: 'request_id',
      select: 'user_id guest_id status',
      populate: { path: 'user_id', select: 'name student_id' },
    })
    .sort({ priority: -1, position: 1, created_at: 1 })
    .lean();
}

async function enqueueApprovedRequest(songRequest) {
  const lastInQueue = await QueueItem.findOne({ status: 'WAITING' })
    .sort({ position: -1 })
    .select('position')
    .lean();
  const nextPosition = lastInQueue ? lastInQueue.position + 1 : 1;

  return QueueItem.create({
    request_id: songRequest._id,
    track_id: songRequest.track_id,
    position: nextPosition,
    priority: 0,
    status: 'WAITING',
  });
}

// @desc  Get remaining quota for current Guest or Student
// @route GET /api/quota
// @access Guest / Student / Admin
const getQuota = async (req, res) => {
  try {
    const settings = await getActiveSettings();
    const quota = await computeQuotaStatus(req.identity, settings);
    return res.status(200).json({ success: true, data: quota });
  } catch (err) {
    console.error('[requestController.getQuota]', err);
    return res.status(500).json({ success: false, message: 'Failed to retrieve quota.' });
  }
};

// @desc  Submit a new song request (Guest or Student)
// @route POST /api/requests
// @access Guest / Student
const createRequest = async (req, res) => {
  try {
    const videoId = req.body?.video_id;
    const validation = await validateAndPrepareSongRequest({
      identity: req.identity,
      videoId,
    });

    if (!validation.ok) {
      return res.status(validation.statusCode).json({
        success: false,
        code: validation.code,
        message: validation.message,
      });
    }

    const { track, initialStatus } = validation;
    const isGuest = req.identity.type === 'GUEST';

    const songRequest = await SongRequest.create({
      user_id: isGuest ? null : req.identity.user._id,
      guest_id: isGuest ? req.identity.guestId : null,
      track_id: track._id,
      status: initialStatus,
    });

    if (isGuest && req.identity.guestSession) {
      req.identity.guestSession.quota_date = getWitaDateString();
      req.identity.guestSession.request_count += 1;
      req.identity.guestSession.last_request_at = new Date();
      await req.identity.guestSession.save();
    }

    if (initialStatus === 'APPROVED') {
      await enqueueApprovedRequest(songRequest);
      const queue = await getPopulatedWaitingQueue();
      emitQueueUpdated(req.io, queue);
    } else {
      emitAdminRequests(req.io, { action: 'NEW_REQUEST', request_id: songRequest._id });
    }

    await logAudit({
      actor_id: isGuest ? null : req.identity.user._id,
      actor_type: isGuest ? 'GUEST' : req.identity.type,
      action: 'SONG_REQUEST_CREATED',
      target: songRequest._id.toString(),
      detail: { video_id: track.video_id, status: initialStatus, guest_id: songRequest.guest_id },
    });

    const populated = await SongRequest.findById(songRequest._id)
      .populate('track_id', 'video_id title channel thumbnail duration embeddable age_limit provider')
      .lean();

    emitRequestStatus(req.io, {
      request_id: songRequest._id,
      status: songRequest.status,
      user_id: songRequest.user_id,
      guest_id: songRequest.guest_id,
      track: populated.track_id,
    });

    return res.status(201).json({ success: true, data: populated });
  } catch (err) {
    console.error('[requestController.createRequest]', err);
    return res.status(500).json({ success: false, message: 'Failed to submit song request.' });
  }
};

// @desc  Get current caller's own requests (by user_id or guest_id)
// @route GET /api/requests/my
// @access Guest / Student
const getMyRequests = async (req, res) => {
  try {
    let filter;
    if (req.identity.type !== 'GUEST' && req.identity.user) {
      filter = { user_id: req.identity.user._id };
    } else if (req.identity.guestId) {
      filter = { guest_id: req.identity.guestId };
    } else {
      return res.status(200).json({ success: true, data: [] });
    }

    const requests = await SongRequest.find(filter)
      .populate('track_id', 'video_id title channel thumbnail duration provider')
      .sort({ created_at: -1 })
      .lean();

    return res.status(200).json({ success: true, data: requests });
  } catch (err) {
    console.error('[requestController.getMyRequests]', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch requests.' });
  }
};

function isRequestOwner(songRequest, identity) {
  if (!identity) return false;
  if (identity.user && songRequest.user_id) {
    return String(songRequest.user_id) === String(identity.user._id);
  }
  if (identity.type === 'GUEST' && identity.guestId && songRequest.guest_id) {
    return songRequest.guest_id === identity.guestId;
  }
  return false;
}

// @desc  Get single request detail (Owner or Admin)
// @route GET /api/requests/:id
// @access Owner / Admin
const getRequestById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Request not found.' });
    }

    const songRequest = await SongRequest.findById(req.params.id)
      .populate('user_id', 'name email student_id')
      .populate('track_id', 'video_id title channel thumbnail duration embeddable age_limit provider')
      .lean();

    if (!songRequest) {
      return res.status(404).json({ success: false, message: 'Request not found.' });
    }

    const isAdmin = req.identity?.type === 'ADMIN';
    const ownerCheck = isRequestOwner(
      { ...songRequest, user_id: songRequest.user_id?._id || songRequest.user_id },
      req.identity
    );

    if (!isAdmin && !ownerCheck) {
      return res.status(403).json({ success: false, message: 'Forbidden: you do not own this request.' });
    }

    return res.status(200).json({ success: true, data: songRequest });
  } catch (err) {
    console.error('[requestController.getRequestById]', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch request.' });
  }
};

// @desc  Cancel own request (as long as not PLAYING / already finalized)
// @route DELETE /api/requests/:id
// @access Owner
const cancelRequest = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Request not found.' });
    }

    const songRequest = await SongRequest.findById(req.params.id);
    if (!songRequest) {
      return res.status(404).json({ success: false, message: 'Request not found.' });
    }

    if (!isRequestOwner(songRequest, req.identity)) {
      return res.status(403).json({ success: false, message: 'Forbidden: you can only cancel your own request.' });
    }

    if (['PLAYING', 'PLAYED', 'SKIPPED', 'REJECTED', 'CANCELLED'].includes(songRequest.status)) {
      return res.status(409).json({
        success: false,
        message: `Request with status '${songRequest.status}' cannot be cancelled.`,
      });
    }

    songRequest.status = 'CANCELLED';
    await songRequest.save();

    // Remove any WAITING queue item linked to this request and renumber
    const removedQueue = await QueueItem.findOneAndDelete({
      request_id: songRequest._id,
      status: 'WAITING',
    });

    if (removedQueue) {
      const remaining = await QueueItem.find({ status: 'WAITING' }).sort({ position: 1 });
      await Promise.all(
        remaining.map((item, idx) => QueueItem.findByIdAndUpdate(item._id, { position: idx + 1 }))
      );
      const queue = await getPopulatedWaitingQueue();
      emitQueueUpdated(req.io, queue);
    }

    emitRequestStatus(req.io, {
      request_id: songRequest._id,
      status: songRequest.status,
      user_id: songRequest.user_id,
      guest_id: songRequest.guest_id,
    });
    emitAdminRequests(req.io, { action: 'CANCELLED', request_id: songRequest._id });

    return res.status(200).json({ success: true, data: songRequest });
  } catch (err) {
    console.error('[requestController.cancelRequest]', err);
    return res.status(500).json({ success: false, message: 'Failed to cancel request.' });
  }
};

module.exports = {
  getQuota,
  createRequest,
  getMyRequests,
  getRequestById,
  cancelRequest,
  getPopulatedWaitingQueue,
  enqueueApprovedRequest,
};
