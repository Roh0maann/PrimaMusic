const crypto = require('crypto');
const { env } = require('../config/env');
const GuestSession = require('../models/GuestSession');
const { getWitaDateString } = require('../utils/witaTime');

const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const GUEST_COOKIE_NAME = 'guest_id';
const GUEST_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function hashIp(ip) {
  const salt = env.cookieSecret || env.jwtSecret || 'primamusic-ip-salt';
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
    sameSite: env.cookieSameSite,
    secure: env.cookieSecure,
    maxAge: GUEST_TTL_MS,
    path: '/',
  };
}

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

function resolveIdentity({ autoCreate = false } = {}) {
  return async (req, res, next) => {
    try {
      if (req.user) {
        req.identity = {
          type: req.user.role,
          user: req.user,
          guestSession: null,
          guestId: null,
          ipHash: hashIp(getClientIp(req)),
        };
        return next();
      }

      const signedVal = req.signedCookies?.[GUEST_COOKIE_NAME];

      if (signedVal === false) {
        res.clearCookie(GUEST_COOKIE_NAME, { path: '/' });
        return res.status(401).json({
          success: false,
          message: 'Invalid or tampered guest session cookie.',
        });
      }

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
