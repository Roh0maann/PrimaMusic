const express = require('express');
const router = express.Router();
const { initGuestSession } = require('../controllers/guest.controller');

router.post('/session', initGuestSession);

module.exports = router;
