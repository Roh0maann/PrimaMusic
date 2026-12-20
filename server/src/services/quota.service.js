const SongRequest = require('../models/SongRequest');
const { getStartOfWitaDay } = require('../utils/witaTime');
const { getActiveSettings, isRequestWindowOpen } = require('./setting.service');

/**
 * Resolve daily limit, cooldown, and MongoDB owner filter for a guest or student identity.
 */
function getQuotaParams(identity, settings) {
  const isGuest = identity.type === 'GUEST';
  return {
    isGuest,
    limit: isGuest ? settings.guest_request_limit : settings.student_request_limit,
    cooldownMinutes: isGuest ? settings.guest_cooldown_minutes : settings.student_cooldown_minutes,
    ownerFilter: isGuest ? { guest_id: identity.guestId } : { user_id: identity.user._id },
  };
}

/**
 * Compute daily usage, remaining quota, cooldown seconds, and request window state.
 */
async function computeQuotaStatus(identity, settings) {
  const { isGuest, limit, cooldownMinutes, ownerFilter } = getQuotaParams(identity, settings);
  const startOfDay = getStartOfWitaDay();

  let used = 0;
  let lastRequestAt = null;

  if (!isGuest || identity.guestId) {
    const activeFilter = {
      ...ownerFilter,
      status: { $nin: ['CANCELLED', 'REJECTED'] },
    };

    used = await SongRequest.countDocuments({
      ...activeFilter,
      created_at: { $gte: startOfDay },
    });

    const latestReq = await SongRequest.findOne(activeFilter)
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
 * Load active settings and return quota status for the given identity.
 */
async function getQuotaForIdentity(identity) {
  const settings = await getActiveSettings();
  return computeQuotaStatus(identity, settings);
}

module.exports = {
  getQuotaParams,
  computeQuotaStatus,
  getQuotaForIdentity,
};
