const express = require('express');
const router = express.Router();
const {
  getCurrent,
  play,
  pause,
  resume,
  seek,
  skip,
  reportEnded,
  reportError,
} = require('../controllers/player.controller');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/requireRole');

router.get('/current', getCurrent);
router.post('/play', protect, requireRole('ADMIN'), play);
router.post('/pause', protect, requireRole('ADMIN'), pause);
router.post('/resume', protect, requireRole('ADMIN'), resume);
router.post('/seek', protect, requireRole('ADMIN'), seek);
router.post('/skip', protect, requireRole('ADMIN'), skip);
router.post('/ended', protect, requireRole('ADMIN'), reportEnded);
router.post('/error', protect, requireRole('ADMIN'), reportError);

module.exports = router;
