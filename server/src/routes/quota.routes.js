const express = require('express');
const router = express.Router();
const { getQuota } = require('../controllers/request.controller');
const { optionalAuth } = require('../middleware/auth');
const { resolveIdentity } = require('../middleware/guestSession');

router.get('/', optionalAuth, resolveIdentity(), getQuota);

module.exports = router;
