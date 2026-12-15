const express = require('express');
const router = express.Router();
const { searchMusic, getMusicById } = require('../controllers/musicController');
const { searchRateLimiter } = require('../middlewares/rateLimiter');

router.get('/search', searchRateLimiter, searchMusic);
router.get('/:videoId', getMusicById);

module.exports = router;
