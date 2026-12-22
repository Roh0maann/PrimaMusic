const express = require('express');
const router = express.Router();
const { register, login, logout, getMe, updateMe, changePassword } = require('../controllers/auth.controller');
const { protect } = require('../middleware/auth');
const { authRateLimiter } = require('../middleware/rateLimit');

router.post('/register', authRateLimiter, register);
router.post('/login', authRateLimiter, login);
router.post('/logout', protect, logout);
router.get('/me', protect, getMe);
router.patch('/me', protect, updateMe);
router.put('/password', protect, changePassword);

module.exports = router;
