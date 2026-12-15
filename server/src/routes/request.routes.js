const express = require('express');
const router = express.Router();
const {
  createRequest,
  getMyRequests,
  getRequestById,
  cancelRequest,
} = require('../controllers/request.controller');
const { optionalAuth } = require('../middleware/auth');
const { resolveIdentity } = require('../middleware/guestSession');
const { requestRateLimiter } = require('../middleware/rateLimit');

router.post(
  '/',
  optionalAuth,
  resolveIdentity({ autoCreate: true }),
  requestRateLimiter,
  createRequest
);
router.get('/my', optionalAuth, resolveIdentity(), getMyRequests);
router.get('/:id', optionalAuth, resolveIdentity(), getRequestById);
router.delete('/:id', optionalAuth, resolveIdentity(), cancelRequest);

module.exports = router;
