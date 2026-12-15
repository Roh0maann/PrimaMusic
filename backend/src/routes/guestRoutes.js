const express = require('express');
const router = express.Router();
const { initGuestSession } = require('../controllers/guestController');

router.post('/session', initGuestSession);

module.exports = router;
