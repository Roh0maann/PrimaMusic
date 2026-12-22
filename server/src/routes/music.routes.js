const express = require('express');
const router = express.Router();
const { searchMusic, getMusicById, getRecommendations } = require('../controllers/music.controller');
const { searchRateLimiter } = require('../middleware/rateLimit');

router.get('/search', searchRateLimiter, searchMusic);
router.get('/recommendations', getRecommendations);
router.get('/:videoId', getMusicById);

module.exports = router;
