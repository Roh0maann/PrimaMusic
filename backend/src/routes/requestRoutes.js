const express = require('express');
const router = express.Router();
const {
  createRequest,
  getMyRequests,
  getRequestById,
  cancelRequest,
} = require('../controllers/requestController');
const { optionalAuth } = require('../middlewares/auth');
const { resolveIdentity } = require('../middlewares/guestSession');
const { requestRateLimiter } = require('../middlewares/rateLimiter');

router.post('/', optionalAuth, resolveIdentity({ autoCreate: true }), requestRateLimiter, createRequest);
router.get('/my', optionalAuth, resolveIdentity(), getMyRequests);
router.get('/:id', optionalAuth, resolveIdentity(), getRequestById);
router.delete('/:id', optionalAuth, resolveIdentity(), cancelRequest);

module.exports = router;
