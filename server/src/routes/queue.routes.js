const express = require('express');
const router = express.Router();
const {
  getQueue,
  addToQueueManual,
  reorderQueue,
  updateQueueItem,
  removeFromQueue,
} = require('../controllers/queue.controller');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/requireRole');

router.get('/', getQueue);
router.post('/', protect, requireRole('ADMIN'), addToQueueManual);
router.patch('/reorder', protect, requireRole('ADMIN'), reorderQueue);
router.patch('/:id', protect, requireRole('ADMIN'), updateQueueItem);
router.delete('/:id', protect, requireRole('ADMIN'), removeFromQueue);

module.exports = router;
