const mongoose = require('mongoose');
const SongRequest = require('../models/SongRequest');
const ModerationLog = require('../models/ModerationLog');
const AppError = require('../utils/appError');
const { logAudit } = require('../utils/auditLogger');
const { getWaitingQueue, enqueueApprovedRequest } = require('./queue.service');
const { emitQueueUpdated, emitRequestStatus, emitAdminRequests } = require('../sockets');

const MODERATION_ACTIONS = {
  APPROVE: {
    nextStatus: 'APPROVED',
    defaultReason: null,
  },
  REJECT: {
    nextStatus: 'REJECTED',
    defaultReason: 'Ditolak oleh Admin.',
  },
};

/**
 * List song requests for admin moderation, defaulting to PENDING and NEEDS_REVIEW.
 */
async function listModerationRequests(status) {
  const filter = status
    ? { status: String(status).toUpperCase() }
    : { status: { $in: ['PENDING', 'NEEDS_REVIEW'] } };

  return SongRequest.find(filter)
    .populate('user_id', 'name email student_id')
    .populate('track_id', 'video_id title channel thumbnail duration embeddable age_limit provider')
    .sort({ created_at: 1 })
    .lean();
}

/**
 * Shared moderation handler for approving or rejecting a pending song request.
 */
async function moderateRequest({ id, action, reason, actorUser, io }) {
  const config = MODERATION_ACTIONS[action];
  if (!config) {
    throw new AppError(400, 'Invalid moderation action.', 'INVALID_ACTION');
  }

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(404, 'Request not found.', 'NOT_FOUND');
  }

  const songRequest = await SongRequest.findById(id).populate(
    'track_id',
    'video_id title channel thumbnail duration'
  );
  if (!songRequest) {
    throw new AppError(404, 'Request not found.', 'NOT_FOUND');
  }

  if (!['PENDING', 'NEEDS_REVIEW'].includes(songRequest.status)) {
    throw new AppError(409, 'Request has already been moderated.', 'ALREADY_MODERATED');
  }

  const cleanReason = reason ? String(reason).trim() : config.defaultReason;
  songRequest.status = config.nextStatus;
  songRequest.moderation_reason = cleanReason;
  await songRequest.save();

  if (action === 'APPROVE') {
    await enqueueApprovedRequest(songRequest);
  }

  await ModerationLog.create({
    request_id: songRequest._id,
    moderator_id: actorUser._id,
    action,
    reason: cleanReason,
  });

  await logAudit({
    actor_id: actorUser._id,
    actor_type: 'ADMIN',
    action,
    target: songRequest._id.toString(),
    detail: { video_id: songRequest.track_id?.video_id, reason: cleanReason },
  });

  if (action === 'APPROVE') {
    const queue = await getWaitingQueue();
    emitQueueUpdated(io, queue);
  }

  emitRequestStatus(io, {
    request_id: songRequest._id,
    status: songRequest.status,
    moderation_reason: songRequest.moderation_reason,
    user_id: songRequest.user_id,
    guest_id: songRequest.guest_id,
    track: songRequest.track_id,
  });
  emitAdminRequests(io, { action: config.nextStatus, request_id: songRequest._id });

  return songRequest;
}

function approveRequest({ id, reason, actorUser, io }) {
  return moderateRequest({ id, action: 'APPROVE', reason, actorUser, io });
}

function rejectRequest({ id, reason, actorUser, io }) {
  return moderateRequest({ id, action: 'REJECT', reason, actorUser, io });
}

module.exports = {
  listModerationRequests,
  approveRequest,
  rejectRequest,
};
