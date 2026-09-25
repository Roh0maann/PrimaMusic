const express = require('express');
const router = express.Router();
const {
  getQueue, reorderQueue, removeFromQueue,
  play, pause, skip, getNowPlaying
} = require('../controllers/queueController');
const { protect, authorize } = require('../middlewares/auth');

// Anyone logged in can see the queue and now-playing
router.get('/', protect, getQueue);
router.get('/now-playing', getNowPlaying); // public — used by Now Playing widget

// Operator can control playback
router.post('/play', protect, authorize('OPERATOR'), play);
router.post('/pause', protect, authorize('OPERATOR'), pause);
router.post('/skip', protect, authorize('OPERATOR'), skip);

// Operator can manage queue ordering
router.patch('/reorder', protect, authorize('OPERATOR'), reorderQueue);
router.delete('/:id', protect, authorize('OPERATOR'), removeFromQueue);

module.exports = router;
