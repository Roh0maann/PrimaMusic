const express = require('express');
const router = express.Router();
const { getQuota } = require('../controllers/requestController');
const { optionalAuth } = require('../middlewares/auth');
const { resolveIdentity } = require('../middlewares/guestSession');

router.get('/', optionalAuth, resolveIdentity(), getQuota);

module.exports = router;
