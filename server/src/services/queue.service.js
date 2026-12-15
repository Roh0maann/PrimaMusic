const mongoose = require('mongoose');
const QueueItem = require('../models/QueueItem');
const SongRequest = require('../models/SongRequest');
const Track = require('../models/Track');
const Setting = require('../models/Setting');
const AppError = require('../utils/appError');
const { logAudit } = require('../utils/auditLogger');
const { getYtdlpService, isValidVideoId } = require('./ytdlp.service');
const { emitQueueUpdated, emitRequestStatus } = require('../sockets');

async function getWaitingQueue() {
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

async function renumberWaitingQueue() {
  const waiting = await QueueItem.find({ status: 'WAITING' }).sort({
    priority: -1,
    position: 1,
    created_at: 1,
  });
  await Promise.all(
    waiting.map((item, idx) =>
      item.position !== idx + 1 ? QueueItem.findByIdAndUpdate(item._id, { position: idx + 1 }) : null
    )
  );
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

async function resolveOrCreateTrackByVideoId(videoId) {
  let track = await Track.findOne({ video_id: videoId });
  if (track) return track;

  const meta = await getYtdlpService().getTrackMetadata(videoId);
  if (meta.is_unavailable || meta.is_live || !meta.embeddable) {
    throw new AppError(400, 'Video must be available, non-live, and embeddable.', 'INVALID_VIDEO');
  }

  track = await Track.findOneAndUpdate(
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
  );
  return track;
}

async function manualAddTrack({ videoId, priority = 0, actorUser, io }) {
  if (!isValidVideoId(videoId)) {
    throw new AppError(400, 'Valid YouTube video_id is required.', 'INVALID_VIDEO_ID');
  }

  const settings = (await Setting.findOne().lean()) || { max_queue_length: 50 };
  const maxQueueLength = settings.max_queue_length || 50;
  const currentWaitingCount = await QueueItem.countDocuments({ status: 'WAITING' });
  if (currentWaitingCount >= maxQueueLength) {
    throw new AppError(409, `Queue is full (maximum ${maxQueueLength} songs).`, 'QUEUE_FULL');
  }

  const track = await resolveOrCreateTrackByVideoId(videoId);
  const last = await QueueItem.findOne({ status: 'WAITING' })
    .sort({ position: -1 })
    .select('position')
    .lean();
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
    actor_id: actorUser._id,
    actor_type: 'ADMIN',
    action: 'QUEUE_MANUAL_ADD',
    target: item._id.toString(),
    detail: { video_id: track.video_id, title: track.title },
  });

  const queue = await getWaitingQueue();
  emitQueueUpdated(io, queue);

  return QueueItem.findById(item._id)
    .populate('track_id', 'video_id title channel thumbnail duration embeddable age_limit provider')
    .lean();
}

async function reorderQueue({ orderedIds, actorUser, io }) {
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    throw new AppError(400, 'ordered_ids must be a non-empty array.', 'INVALID_ORDER');
  }

  await Promise.all(
    orderedIds.map((id, index) =>
      QueueItem.findOneAndUpdate({ _id: id, status: 'WAITING' }, { position: index + 1, priority: 0 })
    )
  );

  await logAudit({
    actor_id: actorUser._id,
    actor_type: 'ADMIN',
    action: 'REORDER',
    target: 'queue',
    detail: { ordered_ids: orderedIds },
  });

  const queue = await getWaitingQueue();
  emitQueueUpdated(io, queue);
  return queue;
}

async function updateQueueItem({ id, position, priority, status, action, actorUser, io }) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(404, 'Queue item not found.', 'NOT_FOUND');
  }

  const item = await QueueItem.findById(id);
  if (!item) {
    throw new AppError(404, 'Queue item not found.', 'NOT_FOUND');
  }

  const waiting = await QueueItem.find({ status: 'WAITING' }).sort({
    priority: -1,
    position: 1,
    created_at: 1,
  });

  if (
    action === 'play_next' ||
    action === 'move_up' ||
    action === 'move_down' ||
    position !== undefined
  ) {
    const idx = waiting.findIndex((w) => String(w._id) === String(item._id));
    if (idx === -1) {
      throw new AppError(400, 'Only WAITING items can be reordered.', 'INVALID_STATE');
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
        throw new AppError(400, 'Position must be >= 1.', 'INVALID_POSITION');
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
      throw new AppError(400, 'Invalid queue item status.', 'INVALID_STATUS');
    }
    await QueueItem.findByIdAndUpdate(item._id, { status });
  }

  await logAudit({
    actor_id: actorUser._id,
    actor_type: 'ADMIN',
    action: 'REORDER',
    target: item._id.toString(),
    detail: { action, position, priority, status },
  });

  const queue = await getWaitingQueue();
  emitQueueUpdated(io, queue);
  return queue;
}

async function removeQueueItem({ id, actorUser, io }) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(404, 'Queue item not found.', 'NOT_FOUND');
  }

  const item = await QueueItem.findById(id);
  if (!item) {
    throw new AppError(404, 'Queue item not found.', 'NOT_FOUND');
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
      emitRequestStatus(io, {
        request_id: updatedReq._id,
        status: updatedReq.status,
        moderation_reason: updatedReq.moderation_reason,
        user_id: updatedReq.user_id,
        guest_id: updatedReq.guest_id,
      });
    }
  }

  await logAudit({
    actor_id: actorUser._id,
    actor_type: 'ADMIN',
    action: 'QUEUE_REMOVE',
    target: id,
  });

  const queue = await getWaitingQueue();
  emitQueueUpdated(io, queue);
  return queue;
}

module.exports = {
  getWaitingQueue,
  renumberWaitingQueue,
  enqueueApprovedRequest,
  resolveOrCreateTrackByVideoId,
  manualAddTrack,
  reorderQueue,
  updateQueueItem,
  removeQueueItem,
};
