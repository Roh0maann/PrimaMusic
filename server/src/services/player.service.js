const QueueItem = require('../models/QueueItem');
const SongRequest = require('../models/SongRequest');
const PlaylistItem = require('../models/PlaylistItem');
const PlaybackHistory = require('../models/PlaybackHistory');
const AppError = require('../utils/appError');
const { logAudit } = require('../utils/auditLogger');
const { getWaitingQueue, renumberWaitingQueue } = require('./queue.service');
const { emitQueueUpdated, emitPlayerState, emitRequestStatus } = require('../sockets');

const runtimeState = {
  isPaused: false,
  startedAtMs: null,
  pausedAtMs: null,
  accumulatedPausedMs: 0,
  source: 'IDLE',
  playlistCursorIndex: 0,
};

function resetRuntimeState() {
  runtimeState.isPaused = false;
  runtimeState.startedAtMs = null;
  runtimeState.pausedAtMs = null;
  runtimeState.accumulatedPausedMs = 0;
  runtimeState.source = 'IDLE';
  runtimeState.playlistCursorIndex = 0;
}

function getElapsedSeconds() {
  if (!runtimeState.startedAtMs) return 0;
  const now =
    runtimeState.isPaused && runtimeState.pausedAtMs ? runtimeState.pausedAtMs : Date.now();
  const activeMs = Math.max(0, now - runtimeState.startedAtMs - runtimeState.accumulatedPausedMs);
  return Math.floor(activeMs / 1000);
}

async function getCurrentPlayerState() {
  const playing = await QueueItem.findOne({ status: 'PLAYING' })
    .populate('track_id', 'video_id title channel thumbnail duration embeddable age_limit provider')
    .populate({
      path: 'request_id',
      select: 'user_id guest_id status',
      populate: { path: 'user_id', select: 'name student_id' },
    })
    .lean();

  if (!playing) {
    return {
      status: 'IDLE',
      track: null,
      queue_item_id: null,
      request_id: null,
      requested_by: null,
      elapsed_seconds: 0,
      source: 'IDLE',
    };
  }

  let requestedBy = null;
  if (playing.request_id) {
    if (playing.request_id.user_id) {
      requestedBy = playing.request_id.user_id.name || 'Mahasiswa';
    } else if (playing.request_id.guest_id) {
      requestedBy = 'Guest';
    }
  } else {
    requestedBy = runtimeState.source === 'PLAYLIST' ? 'Campus Playlist' : 'Admin';
  }

  return {
    status: runtimeState.isPaused ? 'PAUSED' : 'PLAYING',
    track: playing.track_id || null,
    queue_item_id: playing._id,
    request_id: playing.request_id?._id || null,
    requested_by: requestedBy,
    elapsed_seconds: getElapsedSeconds(),
    source: runtimeState.source === 'IDLE' ? 'QUEUE' : runtimeState.source,
  };
}

async function startNextTrack(io) {
  const existingPlaying = await QueueItem.findOne({ status: 'PLAYING' });
  if (existingPlaying) {
    return getCurrentPlayerState();
  }

  let chosen = await QueueItem.findOne({ status: 'WAITING' })
    .sort({ priority: -1, position: 1, created_at: 1 })
    .populate('track_id');

  let source = 'QUEUE';

  if (!chosen) {
    const activePlaylist = await PlaylistItem.find({ active: true })
      .sort({ created_at: 1 })
      .populate('track_id');

    if (activePlaylist.length > 0) {
      const idx = runtimeState.playlistCursorIndex % activePlaylist.length;
      const picked = activePlaylist[idx];
      runtimeState.playlistCursorIndex = (idx + 1) % activePlaylist.length;

      if (picked && picked.track_id) {
        chosen = await QueueItem.create({
          request_id: null,
          track_id: picked.track_id._id,
          position: 1,
          priority: 0,
          status: 'WAITING',
        });
        source = 'PLAYLIST';
      }
    }
  }

  if (!chosen) {
    runtimeState.isPaused = false;
    runtimeState.startedAtMs = null;
    runtimeState.pausedAtMs = null;
    runtimeState.accumulatedPausedMs = 0;
    runtimeState.source = 'IDLE';

    const idleState = await getCurrentPlayerState();
    emitPlayerState(io, idleState);
    emitQueueUpdated(io, await getWaitingQueue());
    return null;
  }

  chosen.status = 'PLAYING';
  await chosen.save();

  if (chosen.request_id) {
    const reqDoc = await SongRequest.findByIdAndUpdate(
      chosen.request_id,
      { status: 'PLAYING' },
      { returnDocument: 'after' }
    ).populate('track_id', 'video_id title channel thumbnail duration');

    if (reqDoc) {
      emitRequestStatus(io, {
        request_id: reqDoc._id,
        status: reqDoc.status,
        user_id: reqDoc.user_id,
        guest_id: reqDoc.guest_id,
        track: reqDoc.track_id,
      });
    }
  }

  if (source === 'QUEUE') {
    await renumberWaitingQueue();
  }

  runtimeState.isPaused = false;
  runtimeState.startedAtMs = Date.now();
  runtimeState.pausedAtMs = null;
  runtimeState.accumulatedPausedMs = 0;
  runtimeState.source = source;

  const state = await getCurrentPlayerState();
  emitPlayerState(io, state);
  emitQueueUpdated(io, await getWaitingQueue());
  return state;
}

async function play(io, actorUser) {
  const playing = await QueueItem.findOne({ status: 'PLAYING' });
  if (playing) {
    if (runtimeState.isPaused) {
      return resume(io, actorUser);
    }
    const state = await getCurrentPlayerState();
    emitPlayerState(io, state);
    return state;
  }

  const nextState = await startNextTrack(io);
  if (!nextState) {
    throw new AppError(
      409,
      'Queue and active Campus Playlist are both empty.',
      'PLAYBACK_EMPTY'
    );
  }

  await logAudit({
    actor_id: actorUser?._id || null,
    actor_type: 'ADMIN',
    action: 'PLAY',
    target: nextState.track?.video_id || null,
  });

  return nextState;
}

async function pause(io, actorUser) {
  const playing = await QueueItem.findOne({ status: 'PLAYING' });
  if (!playing) {
    throw new AppError(409, 'Nothing is currently playing.', 'NOTHING_PLAYING');
  }
  if (runtimeState.isPaused) {
    throw new AppError(409, 'Playback is already paused.', 'ALREADY_PAUSED');
  }

  runtimeState.isPaused = true;
  runtimeState.pausedAtMs = Date.now();

  const state = await getCurrentPlayerState();
  emitPlayerState(io, state);

  await logAudit({
    actor_id: actorUser?._id || null,
    actor_type: 'ADMIN',
    action: 'PAUSE',
    target: state.track?.video_id || null,
  });

  return state;
}

async function resume(io, actorUser) {
  const playing = await QueueItem.findOne({ status: 'PLAYING' });
  if (!playing) {
    throw new AppError(409, 'Nothing is currently playing.', 'NOTHING_PLAYING');
  }
  if (!runtimeState.isPaused) {
    throw new AppError(409, 'Playback is not paused.', 'NOT_PAUSED');
  }

  if (runtimeState.pausedAtMs) {
    runtimeState.accumulatedPausedMs += Date.now() - runtimeState.pausedAtMs;
  }
  runtimeState.isPaused = false;
  runtimeState.pausedAtMs = null;

  const state = await getCurrentPlayerState();
  emitPlayerState(io, state);

  await logAudit({
    actor_id: actorUser?._id || null,
    actor_type: 'ADMIN',
    action: 'RESUME',
    target: state.track?.video_id || null,
  });

  return state;
}

async function seek(io, seconds) {
  const playing = await QueueItem.findOne({ status: 'PLAYING' }).populate('track_id', 'duration');
  if (!playing) {
    throw new AppError(409, 'Nothing is currently playing.', 'NOTHING_PLAYING');
  }

  const parsed = Number(seconds);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new AppError(400, 'Invalid seek position.', 'INVALID_SEEK');
  }

  const duration = Number(playing.track_id?.duration) || 0;
  const clampedSeconds = duration > 0 ? Math.min(Math.floor(parsed), duration) : Math.floor(parsed);
  const now = runtimeState.isPaused && runtimeState.pausedAtMs ? runtimeState.pausedAtMs : Date.now();

  runtimeState.startedAtMs = now - clampedSeconds * 1000;
  runtimeState.accumulatedPausedMs = 0;

  const state = await getCurrentPlayerState();
  emitPlayerState(io, state);
  return state;
}

async function finishCurrentAndAdvance({
  io,
  outcome,
  actorUser,
  errorCode = null,
  errorMessage = null,
}) {
  const current = await QueueItem.findOne({ status: 'PLAYING' })
    .populate('request_id')
    .populate('track_id', 'video_id title channel');

  if (!current) {
    if (outcome === 'SKIPPED') {
      throw new AppError(409, 'Nothing is currently playing.', 'NOTHING_PLAYING');
    }
    return { finished: null, next: await getCurrentPlayerState() };
  }

  const startedAt = runtimeState.startedAtMs
    ? new Date(runtimeState.startedAtMs)
    : current.created_at;
  const finishedAt = new Date();

  current.status = outcome;
  await current.save();

  let requestedByUser = null;
  let requestedByGuest = null;

  if (current.request_id) {
    requestedByUser = current.request_id.user_id || null;
    requestedByGuest = current.request_id.guest_id || null;

    const reqStatus = outcome === 'PLAYED' ? 'PLAYED' : 'SKIPPED';
    const updatedReq = await SongRequest.findByIdAndUpdate(
      current.request_id._id,
      { status: reqStatus },
      { returnDocument: 'after' }
    ).populate('track_id', 'video_id title channel thumbnail duration');

    if (updatedReq) {
      emitRequestStatus(io, {
        request_id: updatedReq._id,
        status: updatedReq.status,
        user_id: updatedReq.user_id,
        guest_id: updatedReq.guest_id,
        track: updatedReq.track_id,
      });
    }
  }

  await PlaybackHistory.create({
    track_id: current.track_id._id,
    requested_by_user: requestedByUser,
    requested_by_guest: requestedByGuest,
    started_at: startedAt,
    finished_at: finishedAt,
    status: outcome,
  });

  if (outcome === 'SKIPPED') {
    await logAudit({
      actor_id: actorUser?._id || null,
      actor_type: 'ADMIN',
      action: 'SKIP',
      target: current.track_id?.video_id || null,
      detail: { title: current.track_id?.title },
    });
  } else if (outcome === 'FAILED') {
    console.error('[PlaybackError]', {
      video_id: current.track_id?.video_id,
      errorCode,
      errorMessage,
    });
    await logAudit({
      actor_id: actorUser?._id || null,
      actor_type: actorUser ? 'ADMIN' : 'SYSTEM',
      action: 'PLAYBACK_ERROR',
      target: current.track_id?.video_id || null,
      detail: { errorCode, errorMessage, title: current.track_id?.title },
    });
  }

  const next = await startNextTrack(io);
  return {
    finished: {
      queue_item_id: current._id,
      video_id: current.track_id?.video_id,
      status: outcome,
    },
    next: next || (await getCurrentPlayerState()),
  };
}

module.exports = {
  resetRuntimeState,
  getCurrentPlayerState,
  play,
  pause,
  resume,
  seek,
  finishCurrentAndAdvance,
};
