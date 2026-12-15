const express = require('express');
const router = express.Router();
const {
  getQueue,
  addToQueueManual,
  reorderQueue,
  updateQueueItem,
  removeFromQueue,
} = require('../controllers/queueController');
const { protect, authorize } = require('../middlewares/auth');

router.get('/', getQueue); // Public read-only
router.post('/', protect, authorize('ADMIN'), addToQueueManual);
router.patch('/reorder', protect, authorize('ADMIN'), reorderQueue);
router.patch('/:id', protect, authorize('ADMIN'), updateQueueItem);
router.delete('/:id', protect, authorize('ADMIN'), removeFromQueue);

module.exports = router;
