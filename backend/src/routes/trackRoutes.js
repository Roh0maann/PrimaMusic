const express = require('express');
const router = express.Router();
const { searchTracks, getTrackById } = require('../controllers/trackController');
const { protect } = require('../middlewares/auth');

router.get('/search', protect, searchTracks);
router.get('/:id', protect, getTrackById);

module.exports = router;
