const express = require('express');
const router = express.Router();
const { createRequest, getMyRequests, getAllRequests, moderateRequest } = require('../controllers/requestController');
const { protect, authorize } = require('../middlewares/auth');

// Student
router.post('/', protect, authorize('STUDENT'), createRequest);
router.get('/my', protect, getMyRequests);

// Admin / Operator
router.get('/', protect, authorize('OPERATOR'), getAllRequests);
router.patch('/:id/moderate', protect, authorize('OPERATOR'), moderateRequest);

module.exports = router;
