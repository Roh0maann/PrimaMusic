const {
  GUEST_COOKIE_NAME,
  createGuestSessionAndCookie,
  syncGuestQuotaDate,
} = require('../middlewares/guestSession');
const GuestSession = require('../models/GuestSession');

const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// @desc  Create or validate guest_id signed httpOnly cookie session
// @route POST /api/guest/session
// @access Public
const initGuestSession = async (req, res) => {
  try {
    const signedVal = req.signedCookies?.[GUEST_COOKIE_NAME];

    if (signedVal === false || (!signedVal && req.cookies?.[GUEST_COOKIE_NAME])) {
      res.clearCookie(GUEST_COOKIE_NAME, { path: '/' });
      return res.status(401).json({
        success: false,
        message: 'Invalid or tampered guest session cookie.',
      });
    }

    if (signedVal && UUID_V4_REGEX.test(signedVal)) {
      let existing = await GuestSession.findOne({ guest_id: signedVal });
      if (existing && (!existing.expires_at || existing.expires_at > new Date())) {
        existing = await syncGuestQuotaDate(existing);
        return res.status(200).json({
          success: true,
          created: false,
          data: {
            guest_id: existing.guest_id,
            quota_date: existing.quota_date,
            request_count: existing.request_count,
            last_request_at: existing.last_request_at,
          },
        });
      }
    }

    const session = await createGuestSessionAndCookie(req, res);
    return res.status(201).json({
      success: true,
      created: true,
      data: {
        guest_id: session.guest_id,
        quota_date: session.quota_date,
        request_count: session.request_count,
        last_request_at: session.last_request_at,
      },
    });
  } catch (err) {
    console.error('[guestController.initGuestSession]', err);
    return res.status(500).json({ success: false, message: 'Failed to initialize guest session.' });
  }
};

module.exports = { initGuestSession };
