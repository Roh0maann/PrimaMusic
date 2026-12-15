const mongoose = require('mongoose');
const Setting = require('../models/Setting');
const SongRequest = require('../models/SongRequest');
const QueueItem = require('../models/QueueItem');
const PlaybackHistory = require('../models/PlaybackHistory');
const Blacklist = require('../models/Blacklist');
const ModerationLog = require('../models/ModerationLog');
const Track = require('../models/Track');
const AppError = require('../utils/appError');
const { getWitaDateString, getStartOfWitaDay, getWitaScheduleInfo } = require('../utils/witaTime');
const { logAudit } = require('../utils/auditLogger');
const { getYtdlpService, isValidVideoId } = require('./ytdlp.service');
const { getWaitingQueue, enqueueApprovedRequest, renumberWaitingQueue } = require('./queue.service');
const { emitQueueUpdated, emitRequestStatus, emitAdminRequests } = require('../sockets');

const DAY_ALIASES = {
  '0': 'SUN',
  SUNDAY: 'SUN',
  SUN: 'SUN',
  '1': 'MON',
  MONDAY: 'MON',
  MON: 'MON',
  '2': 'TUE',
  TUESDAY: 'TUE',
  TUE: 'TUE',
  '3': 'WED',
  WEDNESDAY: 'WED',
  WED: 'WED',
  '4': 'THU',
  THURSDAY: 'THU',
  THU: 'THU',
  '5': 'FRI',
  FRIDAY: 'FRI',
  FRI: 'FRI',
  '6': 'SAT',
  SATURDAY: 'SAT',
  SAT: 'SAT',
};

async function getActiveSettings() {
  let settings = await Setting.findOne();
  if (!settings) {
    settings = await Setting.create({});
  }
  return settings;
}

function isRequestWindowOpen(settings, now = new Date()) {
  if (settings.request_status === 'CLOSED') {
    return {
      open: false,
      message: 'Request lagu sedang ditutup oleh Admin.',
    };
  }

  if (settings.request_status === 'SCHEDULED') {
    const { dayCode, time } = getWitaScheduleInfo(now);
    const slots = Array.isArray(settings.schedule) ? settings.schedule : [];
    const matched = slots.some((slot) => {
      const normalizedDay = DAY_ALIASES[String(slot.day || '').trim().toUpperCase()];
      if (normalizedDay !== dayCode) return false;
      return time >= slot.start_time && time <= slot.end_time;
    });

    if (!matched) {
      return {
        open: false,
        message: 'Request lagu sedang ditutup (di luar jadwal operasional).',
      };
    }
  }

  return { open: true, message: null };
}

function getQuotaParams(identity, settings) {
  const isGuest = identity.type === 'GUEST';
  return {
    isGuest,
    limit: isGuest ? settings.guest_request_limit : settings.student_request_limit,
    cooldownMinutes: isGuest ? settings.guest_cooldown_minutes : settings.student_cooldown_minutes,
    ownerFilter: isGuest ? { guest_id: identity.guestId } : { user_id: identity.user._id },
  };
}

async function computeQuotaStatus(identity, settings) {
  const { isGuest, limit, cooldownMinutes, ownerFilter } = getQuotaParams(identity, settings);
  const startOfDay = getStartOfWitaDay();

  let used = 0;
  let lastRequestAt = null;

  if (!isGuest || identity.guestId) {
    used = await SongRequest.countDocuments({
      ...ownerFilter,
      created_at: { $gte: startOfDay },
      status: { $nin: ['CANCELLED', 'REJECTED'] },
    });

    const latestReq = await SongRequest.findOne({
      ...ownerFilter,
      status: { $nin: ['CANCELLED', 'REJECTED'] },
    })
      .sort({ created_at: -1 })
      .select('created_at')
      .lean();

    lastRequestAt = latestReq?.created_at || identity.guestSession?.last_request_at || null;
  }

  let cooldownRemainingSeconds = 0;
  if (lastRequestAt && cooldownMinutes > 0) {
    const cooldownMs = cooldownMinutes * 60 * 1000;
    const elapsedMs = Date.now() - new Date(lastRequestAt).getTime();
    if (elapsedMs < cooldownMs) {
      cooldownRemainingSeconds = Math.ceil((cooldownMs - elapsedMs) / 1000);
    }
  }

  const windowStatus = isRequestWindowOpen(settings);

  return {
    actor_type: identity.type,
    limit,
    used,
    remaining: Math.max(0, limit - used),
    cooldown_minutes: cooldownMinutes,
    cooldown_remaining_seconds: cooldownRemainingSeconds,
    request_open: windowStatus.open,
    request_status: settings.request_status,
    closed_message: windowStatus.message,
  };
}

/**
 * Execute Request Validation in strict order (cheap DB checks before yt-dlp).
 */
async function validateAndPrepareSongRequest({ identity, videoId }) {
  const settings = await getActiveSettings();

  // 1. Request OPEN and schedule
  const windowCheck = isRequestWindowOpen(settings);
  if (!windowCheck.open) {
    throw new AppError(403, windowCheck.message, 'REQUEST_CLOSED');
  }

  // 2. Identity & video_id check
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

  // 3. Daily quota check (WITA)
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

  // 4. Cooldown check
  if (quota.cooldown_remaining_seconds > 0) {
    const minsLeft = Math.ceil(quota.cooldown_remaining_seconds / 60);
    throw new AppError(
      429,
      `Mohon tunggu ${minsLeft} menit lagi sebelum mengirim request berikutnya.`,
      'COOLDOWN_ACTIVE'
    );
  }

  // 5. Max queue length check (default 50 per PRD Section 8)
  const maxQueueLength = settings.max_queue_length || 50;
  const waitingCount = await QueueItem.countDocuments({ status: 'WAITING' });
  if (waitingCount >= maxQueueLength) {
    throw new AppError(
      409,
      `Antrean sudah penuh (maksimal ${maxQueueLength} lagu). Silakan coba lagi nanti.`,
      'QUEUE_FULL'
    );
  }

  // 6. Full video metadata via ytdlp.service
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

  // 7. Max duration check
  if (!meta.duration || meta.duration > settings.max_track_duration_seconds) {
    throw new AppError(
      400,
      `Durasi lagu melebihi batas maksimal (${Math.floor(settings.max_track_duration_seconds / 60)} menit).`,
      'DURATION_EXCEEDED'
    );
  }

  // 8. Blacklist (VIDEO / CHANNEL / KEYWORD) & age_limit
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

  let requiresReview = false;
  if (meta.age_limit >= 18) {
    if (settings.age_restricted_policy === 'AUTO_REJECT') {
      throw new AppError(
        403,
        'Video dengan batas usia 18+ ditolak otomatis oleh kebijakan kampus.',
        'AGE_RESTRICTED'
      );
    }
    requiresReview = true;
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
  );

  // 9. Duplicate check
  const activeReq = await SongRequest.findOne({
    track_id: track._id,
    status: { $in: ['PENDING', 'NEEDS_REVIEW', 'APPROVED', 'QUEUED', 'PLAYING'] },
  }).lean();

  const activeQueue = await QueueItem.findOne({
    track_id: track._id,
    status: { $in: ['WAITING', 'PLAYING'] },
  }).lean();

  if (activeReq || activeQueue) {
    throw new AppError(
      409,
      'Lagu ini sudah berada dalam antrean atau sedang diputar.',
      'DUPLICATE_REQUEST'
    );
  }

  // 10. Recently played check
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

  let initialStatus = 'PENDING';
  if (settings.moderation_mode === 'STRICT') {
    initialStatus = requiresReview ? 'NEEDS_REVIEW' : 'PENDING';
  } else if (settings.moderation_mode === 'HYBRID') {
    if (requiresReview) {
      initialStatus = 'NEEDS_REVIEW';
    } else if (identity.type === 'GUEST') {
      initialStatus = 'PENDING';
    } else {
      initialStatus = 'APPROVED';
    }
  } else if (settings.moderation_mode === 'AUTO') {
    initialStatus = requiresReview ? 'NEEDS_REVIEW' : 'APPROVED';
  }

  return { settings, track, initialStatus };
}

async function getQuotaForIdentity(identity) {
  const settings = await getActiveSettings();
  return computeQuotaStatus(identity, settings);
}

async function createSongRequest({ identity, videoId, io }) {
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

async function approveRequest({ id, reason, actorUser, io }) {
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

  const cleanReason = reason ? String(reason).trim() : null;
  songRequest.status = 'APPROVED';
  songRequest.moderation_reason = cleanReason;
  await songRequest.save();

  await enqueueApprovedRequest(songRequest);

  await ModerationLog.create({
    request_id: songRequest._id,
    moderator_id: actorUser._id,
    action: 'APPROVE',
    reason: cleanReason,
  });

  await logAudit({
    actor_id: actorUser._id,
    actor_type: 'ADMIN',
    action: 'APPROVE',
    target: songRequest._id.toString(),
    detail: { video_id: songRequest.track_id?.video_id, reason: cleanReason },
  });

  const queue = await getWaitingQueue();
  emitQueueUpdated(io, queue);
  emitRequestStatus(io, {
    request_id: songRequest._id,
    status: songRequest.status,
    moderation_reason: songRequest.moderation_reason,
    user_id: songRequest.user_id,
    guest_id: songRequest.guest_id,
    track: songRequest.track_id,
  });
  emitAdminRequests(io, { action: 'APPROVED', request_id: songRequest._id });

  return songRequest;
}

async function rejectRequest({ id, reason, actorUser, io }) {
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

  const cleanReason = reason ? String(reason).trim() : 'Ditolak oleh Admin.';
  songRequest.status = 'REJECTED';
  songRequest.moderation_reason = cleanReason;
  await songRequest.save();

  await ModerationLog.create({
    request_id: songRequest._id,
    moderator_id: actorUser._id,
    action: 'REJECT',
    reason: cleanReason,
  });

  await logAudit({
    actor_id: actorUser._id,
    actor_type: 'ADMIN',
    action: 'REJECT',
    target: songRequest._id.toString(),
    detail: { video_id: songRequest.track_id?.video_id, reason: cleanReason },
  });

  emitRequestStatus(io, {
    request_id: songRequest._id,
    status: songRequest.status,
    moderation_reason: songRequest.moderation_reason,
    user_id: songRequest.user_id,
    guest_id: songRequest.guest_id,
    track: songRequest.track_id,
  });
  emitAdminRequests(io, { action: 'REJECTED', request_id: songRequest._id });

  return songRequest;
}

module.exports = {
  getActiveSettings,
  isRequestWindowOpen,
  computeQuotaStatus,
  validateAndPrepareSongRequest,
  getQuotaForIdentity,
  createSongRequest,
  getMyRequests,
  getRequestById,
  cancelRequest,
  listModerationRequests,
  approveRequest,
  rejectRequest,
};
