const mongoose = require('mongoose');
const SongRequest = require('../models/SongRequest');
const QueueItem = require('../models/QueueItem');
const PlaybackHistory = require('../models/PlaybackHistory');
const Blacklist = require('../models/Blacklist');
const Track = require('../models/Track');
const AppError = require('../utils/appError');
const { getWitaDateString } = require('../utils/witaTime');
const { logAudit } = require('../utils/auditLogger');
const { getYtdlpService, isValidVideoId } = require('./ytdlp.service');
const { getWaitingQueue, enqueueApprovedRequest, renumberWaitingQueue } = require('./queue.service');
const { getActiveSettings, isRequestWindowOpen } = require('./setting.service');
const { computeQuotaStatus } = require('./quota.service');
const { emitQueueUpdated, emitRequestStatus, emitAdminRequests } = require('../sockets');

const inFlightRequests = new Set();

function assertValidIdentityAndVideoId(identity, videoId) {
  if (
    !identity ||
    (identity.type === 'GUEST' && !identity.guestId) ||
    (identity.type !== 'GUEST' && !identity.user)
  ) {
    throw new AppError(401, 'Valid session or login is required.', 'IDENTITY_REQUIRED');
  }

  if (!isValidVideoId(videoId)) {
    throw new AppError(400, 'Invalid YouTube video_id format.', 'INVALID_VIDEO_ID');
  }
}

async function assertQuotaAndQueueCapacity(identity, settings) {
  const quota = await computeQuotaStatus(identity, settings);
  if (quota.used >= quota.limit) {
    const message =
      identity.type === 'GUEST'
        ? `Kuota request Guest hari ini habis (${quota.limit} lagu/hari). Silakan login atau daftar akun Mahasiswa untuk kuota lebih besar!`
        : `Kuota request harian Anda telah mencapai batas (${quota.limit} lagu/hari). Coba lagi besok pukul 00:00 WITA.`;
    throw new AppError(
      429,
      message,
      identity.type === 'GUEST' ? 'GUEST_QUOTA_EXCEEDED' : 'STUDENT_QUOTA_EXCEEDED'
    );
  }

  if (quota.cooldown_remaining_seconds > 0) {
    const minsLeft = Math.ceil(quota.cooldown_remaining_seconds / 60);
    throw new AppError(
      429,
      `Mohon tunggu ${minsLeft} menit lagi sebelum mengirim request berikutnya.`,
      'COOLDOWN_ACTIVE'
    );
  }

  const maxQueueLength = settings.max_queue_length || 50;
  const waitingCount = await QueueItem.countDocuments({ status: 'WAITING' });
  if (waitingCount >= maxQueueLength) {
    throw new AppError(
      409,
      `Antrean sudah penuh (maksimal ${maxQueueLength} lagu). Silakan coba lagi nanti.`,
      'QUEUE_FULL'
    );
  }
}

async function fetchValidatedTrackMetadata(videoId, settings) {
  let meta;
  try {
    meta = await getYtdlpService().getTrackMetadata(videoId);
  } catch (err) {
    if (err instanceof AppError && err.code === 'VIDEO_UNAVAILABLE') {
      throw new AppError(
        400,
        'Video tidak ditemukan, bersifat privat, atau telah dihapus.',
        'VIDEO_UNAVAILABLE'
      );
    }
    throw err;
  }

  if (meta.is_unavailable) {
    throw new AppError(400, 'Video bersifat privat atau tidak tersedia.', 'VIDEO_UNAVAILABLE');
  }
  if (meta.is_live) {
    throw new AppError(
      400,
      'Video siaran langsung (live stream) tidak dapat di-request.',
      'LIVE_VIDEO_NOT_ALLOWED'
    );
  }
  if (!meta.embeddable) {
    throw new AppError(
      400,
      'Video tidak mengizinkan pemutaran embed di Campus Player.',
      'NOT_EMBEDDABLE'
    );
  }
  if (!meta.duration || meta.duration > settings.max_track_duration_seconds) {
    throw new AppError(
      400,
      `Durasi lagu melebihi batas maksimal (${Math.floor(settings.max_track_duration_seconds / 60)} menit).`,
      'DURATION_EXCEEDED'
    );
  }

  return meta;
}

async function assertNotBlacklistedAndCheckAge(meta, settings) {
  const blacklists = await Blacklist.find({}).lean();
  const titleLower = (meta.title || '').toLowerCase();
  const channelLower = (meta.channel || '').toLowerCase();

  for (const bl of blacklists) {
    if (bl.type === 'VIDEO' && bl.reference_id === meta.video_id) {
      throw new AppError(
        403,
        `Video ini diblokir: ${bl.reason || 'Melanggar kebijakan kampus.'}`,
        'BLACKLISTED_VIDEO'
      );
    }
    if (
      bl.type === 'CHANNEL' &&
      ((bl.reference_id && bl.reference_id.toLowerCase() === channelLower) ||
        (bl.name && bl.name.toLowerCase() === channelLower))
    ) {
      throw new AppError(
        403,
        `Channel ini diblokir: ${bl.reason || 'Melanggar kebijakan kampus.'}`,
        'BLACKLISTED_CHANNEL'
      );
    }
    if (bl.type === 'KEYWORD' && bl.name) {
      const kw = bl.name.toLowerCase();
      if (titleLower.includes(kw) || channelLower.includes(kw)) {
        throw new AppError(
          403,
          `Lagu mengandung kata kunci yang diblokir (${bl.name}).`,
          'BLACKLISTED_KEYWORD'
        );
      }
    }
  }

  if (meta.age_limit >= 18) {
    if (settings.age_restricted_policy === 'AUTO_REJECT') {
      throw new AppError(
        403,
        'Video dengan batas usia 18+ ditolak otomatis oleh kebijakan kampus.',
        'AGE_RESTRICTED'
      );
    }
    return true;
  }

  return false;
}

function upsertTrackFromMetadata(meta) {
  return Track.findOneAndUpdate(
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
}

async function assertNotDuplicateOrRecentlyPlayed(track, settings) {
  const [activeReq, activeQueue] = await Promise.all([
    SongRequest.findOne({
      track_id: track._id,
      status: { $in: ['PENDING', 'NEEDS_REVIEW', 'APPROVED', 'QUEUED', 'PLAYING'] },
    }).lean(),
    QueueItem.findOne({
      track_id: track._id,
      status: { $in: ['WAITING', 'PLAYING'] },
    }).lean(),
  ]);

  if (activeReq || activeQueue) {
    throw new AppError(
      409,
      'Lagu ini sudah berada dalam antrean atau sedang diputar.',
      'DUPLICATE_REQUEST'
    );
  }

  if (settings.recently_played_minutes > 0) {
    const cutoff = new Date(Date.now() - settings.recently_played_minutes * 60 * 1000);
    const recentPlay = await PlaybackHistory.findOne({
      track_id: track._id,
      started_at: { $gte: cutoff },
      status: { $in: ['PLAYED', 'SKIPPED'] },
    }).lean();

    if (recentPlay) {
      throw new AppError(
        409,
        `Lagu ini baru saja diputar. Tunggu ${settings.recently_played_minutes} menit sebelum request ulang.`,
        'RECENTLY_PLAYED'
      );
    }
  }
}

function resolveInitialRequestStatus(settings, identity, requiresReview) {
  if (requiresReview) return 'NEEDS_REVIEW';
  if (settings.moderation_mode === 'AUTO') return 'APPROVED';
  if (settings.moderation_mode === 'HYBRID') {
    return identity.type === 'GUEST' ? 'PENDING' : 'APPROVED';
  }
  return 'PENDING';
}

/**
 * Execute Request Validation in strict order (cheap DB checks before yt-dlp).
 */
async function validateAndPrepareSongRequest({ identity, videoId }) {
  const settings = await getActiveSettings();

  const windowCheck = isRequestWindowOpen(settings);
  if (!windowCheck.open) {
    throw new AppError(403, windowCheck.message, 'REQUEST_CLOSED');
  }

  assertValidIdentityAndVideoId(identity, videoId);
  await assertQuotaAndQueueCapacity(identity, settings);

  const meta = await fetchValidatedTrackMetadata(videoId, settings);
  const requiresReview = await assertNotBlacklistedAndCheckAge(meta, settings);
  const track = await upsertTrackFromMetadata(meta);
  await assertNotDuplicateOrRecentlyPlayed(track, settings);

  const initialStatus = resolveInitialRequestStatus(settings, identity, requiresReview);
  return { settings, track, initialStatus };
}

async function createSongRequest({ identity, videoId, io }) {
  const actorKey =
    identity?.type === 'GUEST'
      ? `guest:${identity?.guestId || 'unknown'}`
      : `user:${identity?.user?._id?.toString() || 'unknown'}`;

  if (inFlightRequests.has(actorKey)) {
    throw new AppError(
      429,
      'Request sebelumnya sedang diproses, mohon tunggu sebentar.',
      'REQUEST_IN_FLIGHT'
    );
  }

  inFlightRequests.add(actorKey);
  try {
    const { track, initialStatus } = await validateAndPrepareSongRequest({ identity, videoId });
    const isGuest = identity.type === 'GUEST';

  const songRequest = await SongRequest.create({
    user_id: isGuest ? null : identity.user._id,
    guest_id: isGuest ? identity.guestId : null,
    track_id: track._id,
    status: initialStatus,
  });

  if (isGuest && identity.guestSession) {
    identity.guestSession.quota_date = getWitaDateString();
    identity.guestSession.request_count += 1;
    identity.guestSession.last_request_at = new Date();
    await identity.guestSession.save();
  }

  if (initialStatus === 'APPROVED') {
    await enqueueApprovedRequest(songRequest);
    const queue = await getWaitingQueue();
    emitQueueUpdated(io, queue);
  } else {
    emitAdminRequests(io, { action: 'NEW_REQUEST', request_id: songRequest._id });
  }

  await logAudit({
    actor_id: isGuest ? null : identity.user._id,
    actor_type: isGuest ? 'GUEST' : identity.type,
    action: 'SONG_REQUEST_CREATED',
    target: songRequest._id.toString(),
    detail: { video_id: track.video_id, status: initialStatus, guest_id: songRequest.guest_id },
  });

  const populated = await SongRequest.findById(songRequest._id)
    .populate('track_id', 'video_id title channel thumbnail duration embeddable age_limit provider')
    .lean();

  emitRequestStatus(io, {
    request_id: songRequest._id,
    status: songRequest.status,
    user_id: songRequest.user_id,
    guest_id: songRequest.guest_id,
    track: populated.track_id,
  });

    return populated;
  } finally {
    inFlightRequests.delete(actorKey);
  }
}

async function getMyRequests(identity) {
  let filter;
  if (identity.type !== 'GUEST' && identity.user) {
    filter = { user_id: identity.user._id };
  } else if (identity.guestId) {
    filter = { guest_id: identity.guestId };
  } else {
    return [];
  }

  return SongRequest.find(filter)
    .populate('track_id', 'video_id title channel thumbnail duration provider')
    .sort({ created_at: -1 })
    .lean();
}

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

async function getRequestById({ id, identity }) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(404, 'Request not found.', 'NOT_FOUND');
  }

  const songRequest = await SongRequest.findById(id)
    .populate('user_id', 'name email student_id')
    .populate('track_id', 'video_id title channel thumbnail duration embeddable age_limit provider')
    .lean();

  if (!songRequest) {
    throw new AppError(404, 'Request not found.', 'NOT_FOUND');
  }

  const isAdmin = identity?.type === 'ADMIN';
  const ownerCheck = isRequestOwner(
    { ...songRequest, user_id: songRequest.user_id?._id || songRequest.user_id },
    identity
  );

  if (!isAdmin && !ownerCheck) {
    throw new AppError(403, 'Forbidden: you do not own this request.', 'FORBIDDEN');
  }

  return songRequest;
}

async function cancelRequest({ id, identity, io }) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(404, 'Request not found.', 'NOT_FOUND');
  }

  const songRequest = await SongRequest.findById(id);
  if (!songRequest) {
    throw new AppError(404, 'Request not found.', 'NOT_FOUND');
  }

  if (!isRequestOwner(songRequest, identity)) {
    throw new AppError(403, 'Forbidden: you can only cancel your own request.', 'FORBIDDEN');
  }

  if (['PLAYING', 'PLAYED', 'SKIPPED', 'REJECTED', 'CANCELLED'].includes(songRequest.status)) {
    throw new AppError(
      409,
      `Request with status '${songRequest.status}' cannot be cancelled.`,
      'INVALID_STATE'
    );
  }

  songRequest.status = 'CANCELLED';
  await songRequest.save();

  const removedQueue = await QueueItem.findOneAndDelete({
    request_id: songRequest._id,
    status: 'WAITING',
  });

  if (removedQueue) {
    await renumberWaitingQueue();
    const queue = await getWaitingQueue();
    emitQueueUpdated(io, queue);
  }

  emitRequestStatus(io, {
    request_id: songRequest._id,
    status: songRequest.status,
    user_id: songRequest.user_id,
    guest_id: songRequest.guest_id,
  });
  emitAdminRequests(io, { action: 'CANCELLED', request_id: songRequest._id });

  return songRequest;
}

module.exports = {
  validateAndPrepareSongRequest,
  createSongRequest,
  getMyRequests,
  getRequestById,
  cancelRequest,
};
