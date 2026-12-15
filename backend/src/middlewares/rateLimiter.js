const { hashIp, getClientIp } = require('./guestSession');

/**
 * Lightweight in-memory sliding-window rate limiter supporting separate
 * per-identity (user_id / guest_id) and loose per-IP (campus NAT) limits.
 */
const stores = new Map();

function getStore(name) {
  if (!stores.has(name)) {
    stores.set(name, new Map());
  }
  return stores.get(name);
}

function clearRateLimiters() {
  for (const store of stores.values()) {
    store.clear();
  }
}

function checkWindow(storeName, key, maxRequests, windowMs) {
  const store = getStore(storeName);
  const now = Date.now();
  const cutoff = now - windowMs;

  const timestamps = (store.get(key) || []).filter((t) => t > cutoff);
  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    store.set(key, timestamps);
    return { allowed: false, retryAfterSec };
  }

  timestamps.push(now);
  store.set(key, timestamps);
  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Create rate limiter middleware.
 * @param {object} config
 * @param {string} config.name - Unique limiter bucket name
 * @param {number} config.windowMs - Window duration in milliseconds
 * @param {number} config.maxPerIdentity - Max requests per user_id / guest_id in window
 * @param {number} config.maxPerIp - Generous max requests per hashed IP (campus NAT safe)
 * @param {string} [config.message] - Safe message on 429
 */
function createRateLimiter({
  name,
  windowMs = 60 * 1000,
  maxPerIdentity = 30,
  maxPerIp = 200,
  message = 'Too many requests. Please slow down and try again shortly.',
}) {
  return (req, res, next) => {
    if (process.env.DISABLE_RATE_LIMIT === 'true') {
      return next();
    }

    const ipHash = hashIp(getClientIp(req));
    const ipCheck = checkWindow(`${name}:ip`, ipHash, maxPerIp, windowMs);
    if (!ipCheck.allowed) {
      res.set('Retry-After', String(ipCheck.retryAfterSec));
      return res.status(429).json({ success: false, code: 'RATE_LIMITED', message });
    }

    const identityKey = req.user?._id
      ? `user:${req.user._id}`
      : req.identity?.guestId
        ? `guest:${req.identity.guestId}`
        : req.signedCookies?.guest_id
          ? `guest:${req.signedCookies.guest_id}`
          : `anon:${ipHash}`;

    // When identity is known (user or guest_id), enforce per-identity limit
    const limitForKey = identityKey.startsWith('anon:') ? maxPerIp : maxPerIdentity;
    const idCheck = checkWindow(`${name}:id`, identityKey, limitForKey, windowMs);
    if (!idCheck.allowed) {
      res.set('Retry-After', String(idCheck.retryAfterSec));
      return res.status(429).json({ success: false, code: 'RATE_LIMITED', message });
    }

    next();
  };
}

const searchRateLimiter = createRateLimiter({
  name: 'search',
  windowMs: Number(process.env.RATE_LIMIT_SEARCH_WINDOW_MS) || 60 * 1000,
  maxPerIdentity: Number(process.env.RATE_LIMIT_SEARCH_MAX) || 20,
  maxPerIp: Number(process.env.RATE_LIMIT_SEARCH_IP_MAX) || 120,
  message: 'Too many search requests. Please wait a moment before searching again.',
});

const requestRateLimiter = createRateLimiter({
  name: 'request',
  windowMs: Number(process.env.RATE_LIMIT_REQUEST_WINDOW_MS) || 60 * 1000,
  maxPerIdentity: Number(process.env.RATE_LIMIT_REQUEST_MAX) || 15,
  maxPerIp: Number(process.env.RATE_LIMIT_REQUEST_IP_MAX) || 150,
  message: 'Too many request submissions. Please wait a moment.',
});

const authRateLimiter = createRateLimiter({
  name: 'auth',
  windowMs: Number(process.env.RATE_LIMIT_AUTH_WINDOW_MS) || 60 * 1000,
  maxPerIdentity: Number(process.env.RATE_LIMIT_AUTH_MAX) || 30,
  maxPerIp: Number(process.env.RATE_LIMIT_AUTH_IP_MAX) || 100,
  message: 'Too many authentication attempts. Please try again shortly.',
});

module.exports = {
  createRateLimiter,
  searchRateLimiter,
  requestRateLimiter,
  authRateLimiter,
  clearRateLimiters,
};
