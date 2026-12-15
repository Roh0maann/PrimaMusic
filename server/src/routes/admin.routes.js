const express = require('express');
const router = express.Router();
const {
  getAdminRequests,
  approveRequest,
  rejectRequest,
  getSettings,
  updateSettings,
  getBlacklists,
  createBlacklist,
  deleteBlacklist,
  getPlaylist,
  addPlaylistItem,
  updatePlaylistItem,
  deletePlaylistItem,
  getPlaybackHistory,
  getModerationHistory,
  getAuditLogs,
} = require('../controllers/admin.controller');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/requireRole');

router.use(protect, requireRole('ADMIN'));

router.get('/requests', getAdminRequests);
router.post('/requests/:id/approve', approveRequest);
router.post('/requests/:id/reject', rejectRequest);

router.get('/settings', getSettings);
router.patch('/settings', updateSettings);

router.get('/blacklists', getBlacklists);
router.post('/blacklists', createBlacklist);
router.delete('/blacklists/:id', deleteBlacklist);

router.get('/playlist', getPlaylist);
router.post('/playlist', addPlaylistItem);
router.patch('/playlist/:id', updatePlaylistItem);
router.delete('/playlist/:id', deletePlaylistItem);

router.get('/history/playback', getPlaybackHistory);
router.get('/history/moderation', getModerationHistory);
router.get('/audit-logs', getAuditLogs);

module.exports = router;
