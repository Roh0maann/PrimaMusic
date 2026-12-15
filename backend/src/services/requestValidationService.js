const Setting = require('../models/Setting');
const SongRequest = require('../models/SongRequest');
const QueueItem = require('../models/QueueItem');
const PlaybackHistory = require('../models/PlaybackHistory');
const Blacklist = require('../models/Blacklist');
const Track = require('../models/Track');
const { getStartOfWitaDay, getWitaScheduleInfo } = require('../utils/witaTime');
const {
  getMusicProvider,
  isValidVideoId,
  ProviderNotFoundError,
  ProviderTimeoutError,
  ProviderUpstreamError,
} = require('../providers/YouTubeProvider');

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
 * Execute Request Validation in strict SRS/SDS order (cheap DB checks before yt-dlp):
 * 1) Request OPEN & schedule
 * 2) Identity (already resolved) & video_id format
 * 3) Daily quota (WITA)
 * 4) Cooldown
 * 5) Full video metadata via yt-dlp (embeddable, live, private/deleted)
 * 6) Max track duration
 * 7) Blacklist (VIDEO/CHANNEL/KEYWORD) & age_limit
 * 8) Duplicate active request/queue
 * 9) Recently played
 */
async function validateAndPrepareSongRequest({ identity, videoId }) {
  const settings = await getActiveSettings();

  // 1. Request OPEN and schedule
  const windowCheck = isRequestWindowOpen(settings);
  if (!windowCheck.open) {
    return {
      ok: false,
      statusCode: 403,
      code: 'REQUEST_CLOSED',
      message: windowCheck.message,
    };
  }

  // 2. Identity & video_id check
  if (!identity || (identity.type === 'GUEST' && !identity.guestId) || (identity.type !== 'GUEST' && !identity.user)) {
    return {
      ok: false,
      statusCode: 401,
      code: 'IDENTITY_REQUIRED',
      message: 'Valid session or login is required.',
    };
  }

  if (!isValidVideoId(videoId)) {
    return {
      ok: false,
      statusCode: 400,
      code: 'INVALID_VIDEO_ID',
      message: 'Invalid YouTube video_id format.',
    };
  }

  // 3. Daily quota check (WITA)
  const quota = await computeQuotaStatus(identity, settings);
  if (quota.used >= quota.limit) {
    const message =
      identity.type === 'GUEST'
        ? `Kuota request Guest hari ini habis (${quota.limit} lagu/hari). Silakan login atau daftar akun Mahasiswa untuk kuota lebih besar!`
        : `Kuota request harian Anda telah mencapai batas (${quota.limit} lagu/hari). Coba lagi besok pukul 00:00 WITA.`;
    return {
      ok: false,
      statusCode: 429,
      code: identity.type === 'GUEST' ? 'GUEST_QUOTA_EXCEEDED' : 'STUDENT_QUOTA_EXCEEDED',
      message,
    };
  }

  // 4. Cooldown check
  if (quota.cooldown_remaining_seconds > 0) {
    const minsLeft = Math.ceil(quota.cooldown_remaining_seconds / 60);
    return {
      ok: false,
      statusCode: 429,
      code: 'COOLDOWN_ACTIVE',
      message: `Mohon tunggu ${minsLeft} menit lagi sebelum mengirim request berikutnya.`,
    };
  }

  // 5. Full video metadata via yt-dlp
  let meta;
  try {
    meta = await getMusicProvider().getTrackMetadata(videoId);
  } catch (err) {
    if (err instanceof ProviderNotFoundError) {
      return {
        ok: false,
        statusCode: 400,
        code: 'VIDEO_UNAVAILABLE',
        message: 'Video tidak ditemukan, bersifat privat, atau telah dihapus.',
      };
    }
    if (err instanceof ProviderTimeoutError) {
      return {
        ok: false,
        statusCode: 504,
        code: 'PROVIDER_TIMEOUT',
        message: err.message,
      };
    }
    if (err instanceof ProviderUpstreamError) {
      return {
        ok: false,
        statusCode: 502,
        code: 'PROVIDER_ERROR',
        message: err.message,
      };
    }
    throw err;
  }

  if (meta.is_unavailable) {
    return {
      ok: false,
      statusCode: 400,
      code: 'VIDEO_UNAVAILABLE',
      message: 'Video bersifat privat atau tidak tersedia.',
    };
  }

  if (meta.is_live) {
    return {
      ok: false,
      statusCode: 400,
      code: 'LIVE_VIDEO_NOT_ALLOWED',
      message: 'Video siaran langsung (live stream) tidak dapat di-request.',
    };
  }

  if (!meta.embeddable) {
    return {
      ok: false,
      statusCode: 400,
      code: 'NOT_EMBEDDABLE',
      message: 'Video tidak mengizinkan pemutaran embed di Campus Player.',
    };
  }

  // 6. Duration check
  if (!meta.duration || meta.duration > settings.max_track_duration_seconds) {
    return {
      ok: false,
      statusCode: 400,
      code: 'DURATION_EXCEEDED',
      message: `Durasi lagu melebihi batas maksimal (${Math.floor(settings.max_track_duration_seconds / 60)} menit).`,
    };
  }

  // 7. Blacklist (VIDEO / CHANNEL / KEYWORD) & age_limit
  const blacklists = await Blacklist.find({}).lean();
  const titleLower = (meta.title || '').toLowerCase();
  const channelLower = (meta.channel || '').toLowerCase();

  for (const bl of blacklists) {
    if (bl.type === 'VIDEO' && bl.reference_id === meta.video_id) {
      return {
        ok: false,
        statusCode: 403,
        code: 'BLACKLISTED_VIDEO',
        message: `Video ini diblokir: ${bl.reason || 'Melanggar kebijakan kampus.'}`,
      };
    }
    if (
      bl.type === 'CHANNEL' &&
      ((bl.reference_id && bl.reference_id.toLowerCase() === channelLower) ||
        (bl.name && bl.name.toLowerCase() === channelLower))
    ) {
      return {
        ok: false,
        statusCode: 403,
        code: 'BLACKLISTED_CHANNEL',
        message: `Channel ini diblokir: ${bl.reason || 'Melanggar kebijakan kampus.'}`,
      };
    }
    if (bl.type === 'KEYWORD' && bl.name) {
      const kw = bl.name.toLowerCase();
      if (titleLower.includes(kw) || channelLower.includes(kw)) {
        return {
          ok: false,
          statusCode: 403,
          code: 'BLACKLISTED_KEYWORD',
          message: `Lagu mengandung kata kunci yang diblokir (${bl.name}).`,
        };
      }
    }
  }

  let requiresReview = false;
  if (meta.age_limit >= 18) {
    if (settings.age_restricted_policy === 'AUTO_REJECT') {
      return {
        ok: false,
        statusCode: 403,
        code: 'AGE_RESTRICTED',
        message: 'Video dengan batas usia 18+ ditolak otomatis oleh kebijakan kampus.',
      };
    }
    requiresReview = true;
  }

  // Upsert track in DB for duplicate, recently played, and relational linking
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

  // 8. Duplicate check
  const activeReq = await SongRequest.findOne({
    track_id: track._id,
    status: { $in: ['PENDING', 'NEEDS_REVIEW', 'APPROVED', 'QUEUED', 'PLAYING'] },
  }).lean();

  const activeQueue = await QueueItem.findOne({
    track_id: track._id,
    status: { $in: ['WAITING', 'PLAYING'] },
  }).lean();

  if (activeReq || activeQueue) {
    return {
      ok: false,
      statusCode: 409,
      code: 'DUPLICATE_REQUEST',
      message: 'Lagu ini sudah berada dalam antrean atau sedang diputar.',
    };
  }

  // 9. Recently played check
  if (settings.recently_played_minutes > 0) {
    const cutoff = new Date(Date.now() - settings.recently_played_minutes * 60 * 1000);
    const recentPlay = await PlaybackHistory.findOne({
      track_id: track._id,
      started_at: { $gte: cutoff },
      status: { $in: ['PLAYED', 'SKIPPED'] },
    }).lean();

    if (recentPlay) {
      return {
        ok: false,
        statusCode: 409,
        code: 'RECENTLY_PLAYED',
        message: `Lagu ini baru saja diputar. Tunggu ${settings.recently_played_minutes} menit sebelum request ulang.`,
      };
    }
  }

  // Determine initial status from moderation_mode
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

  return {
    ok: true,
    settings,
    track,
    initialStatus,
  };
}

module.exports = {
  getActiveSettings,
  isRequestWindowOpen,
  computeQuotaStatus,
  validateAndPrepareSongRequest,
};
