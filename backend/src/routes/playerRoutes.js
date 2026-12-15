const express = require('express');
const router = express.Router();
const {
  getCurrent,
  play,
  pause,
  resume,
  skip,
  reportEnded,
  reportError,
} = require('../controllers/playerController');
const { protect, authorize } = require('../middlewares/auth');

router.get('/current', getCurrent); // Public read-only
router.post('/play', protect, authorize('ADMIN'), play);
router.post('/pause', protect, authorize('ADMIN'), pause);
router.post('/resume', protect, authorize('ADMIN'), resume);
router.post('/skip', protect, authorize('ADMIN'), skip);
router.post('/ended', protect, authorize('ADMIN'), reportEnded);
router.post('/error', protect, authorize('ADMIN'), reportError);

module.exports = router;
