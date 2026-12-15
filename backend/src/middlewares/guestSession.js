const crypto = require('crypto');
const GuestSession = require('../models/GuestSession');
const { getWitaDateString } = require('../utils/witaTime');

const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const GUEST_COOKIE_NAME = 'guest_id';
const GUEST_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function hashIp(ip) {
  const salt = process.env.COOKIE_SECRET || process.env.JWT_SECRET || 'primamusic-ip-salt';
  return crypto.createHmac('sha256', salt).update(String(ip || 'unknown')).digest('hex');
}

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function getGuestCookieOptions() {
  return {
    httpOnly: true,
    signed: true,
    sameSite: process.env.COOKIE_SAMESITE || 'lax',
    secure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
    maxAge: GUEST_TTL_MS,
    path: '/',
  };
}

/**
 * Sync quota_date to current WITA date; reset counter when date rolls over.
 */
async function syncGuestQuotaDate(session) {
  const todayWita = getWitaDateString();
  if (session.quota_date !== todayWita) {
    session.quota_date = todayWita;
    session.request_count = 0;
    session.expires_at = new Date(Date.now() + GUEST_TTL_MS);
    await session.save();
  }
  return session;
}

/**
 * Create a new GuestSession document and set signed httpOnly cookie.
 */
async function createGuestSessionAndCookie(req, res) {
  const guestId = crypto.randomUUID();
  const todayWita = getWitaDateString();
  const ipHash = hashIp(getClientIp(req));
  const expiresAt = new Date(Date.now() + GUEST_TTL_MS);

  const session = await GuestSession.create({
    guest_id: guestId,
    ip_hash: ipHash,
    quota_date: todayWita,
    request_count: 0,
    last_request_at: null,
    expires_at: expiresAt,
  });

  res.cookie(GUEST_COOKIE_NAME, guestId, getGuestCookieOptions());
  return session;
}

/**
 * Middleware factory resolving req.identity as either STUDENT/ADMIN (via JWT) or GUEST (via signed cookie).
 * Rejects tampered signed guest_id cookies with 401.
 * @param {{ autoCreate?: boolean }} [options]
 */
function resolveIdentity({ autoCreate = false } = {}) {
  return async (req, res, next) => {
    try {
      if (req.user) {
        req.identity = {
          type: req.user.role, // 'STUDENT' | 'ADMIN'
          user: req.user,
          guestSession: null,
          guestId: null,
          ipHash: hashIp(getClientIp(req)),
        };
        return next();
      }

      const signedVal = req.signedCookies?.[GUEST_COOKIE_NAME];

      // cookie-parser sets signedCookies[name] = false when signature verification fails
      if (signedVal === false) {
        res.clearCookie(GUEST_COOKIE_NAME, { path: '/' });
        return res.status(401).json({
          success: false,
          message: 'Invalid or tampered guest session cookie.',
        });
      }

      // Also reject if unsigned guest_id cookie was injected directly when signed was expected
      if (!signedVal && req.cookies?.[GUEST_COOKIE_NAME]) {
        res.clearCookie(GUEST_COOKIE_NAME, { path: '/' });
        return res.status(401).json({
          success: false,
          message: 'Invalid guest session cookie signature.',
        });
      }

      let session = null;
      if (signedVal) {
        if (!UUID_V4_REGEX.test(signedVal)) {
          res.clearCookie(GUEST_COOKIE_NAME, { path: '/' });
          return res.status(401).json({
            success: false,
            message: 'Malformed guest session identifier.',
          });
        }

        session = await GuestSession.findOne({ guest_id: signedVal });
        if (session) {
          if (session.expires_at && session.expires_at < new Date()) {
            await session.deleteOne();
            session = null;
          } else {
            session = await syncGuestQuotaDate(session);
          }
        } else if (autoCreate) {
          // Valid signed cookie whose DB record expired/cleared: issue fresh record for same or new UUID
          session = await createGuestSessionAndCookie(req, res);
        }
      } else if (autoCreate) {
        session = await createGuestSessionAndCookie(req, res);
      }

      req.identity = {
        type: 'GUEST',
        user: null,
        guestSession: session,
        guestId: session ? session.guest_id : null,
        ipHash: hashIp(getClientIp(req)),
      };
      return next();
    } catch (err) {
      console.error('[guestSession.resolveIdentity]', err);
      return res.status(500).json({ success: false, message: 'Failed to resolve session.' });
    }
  };
}

module.exports = {
  GUEST_COOKIE_NAME,
  hashIp,
  getClientIp,
  getGuestCookieOptions,
  syncGuestQuotaDate,
  createGuestSessionAndCookie,
  resolveIdentity,
};
