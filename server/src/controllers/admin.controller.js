const moderationService = require('../services/moderation.service');
const adminService = require('../services/admin.service');
const asyncHandler = require('../utils/asyncHandler');

const getAdminRequests = asyncHandler(async (req, res) => {
  const data = await moderationService.listModerationRequests(req.query.status);
  return res.status(200).json({ success: true, data });
});

const approveRequest = asyncHandler(async (req, res) => {
  const data = await moderationService.approveRequest({
    id: req.params.id,
    reason: req.body?.reason,
    actorUser: req.user,
    io: req.io,
  });
  return res.status(200).json({ success: true, data });
});

const rejectRequest = asyncHandler(async (req, res) => {
  const data = await moderationService.rejectRequest({
    id: req.params.id,
    reason: req.body?.reason,
    actorUser: req.user,
    io: req.io,
  });
  return res.status(200).json({ success: true, data });
});

const getSettings = asyncHandler(async (_req, res) => {
  const data = await adminService.getSettings();
  return res.status(200).json({ success: true, data });
});

const updateSettings = asyncHandler(async (req, res) => {
  const data = await adminService.updateSettings({ body: req.body || {}, actorUser: req.user });
  return res.status(200).json({ success: true, data });
});

const getBlacklists = asyncHandler(async (_req, res) => {
  const data = await adminService.getBlacklists();
  return res.status(200).json({ success: true, data });
});

const createBlacklist = asyncHandler(async (req, res) => {
  const data = await adminService.createBlacklist({ ...req.body, actorUser: req.user });
  return res.status(201).json({ success: true, data });
});

const deleteBlacklist = asyncHandler(async (req, res) => {
  const data = await adminService.deleteBlacklist({ id: req.params.id, actorUser: req.user });
  return res.status(200).json({ success: true, data });
});

const getPlaylist = asyncHandler(async (_req, res) => {
  const data = await adminService.getPlaylist();
  return res.status(200).json({ success: true, data });
});

const addPlaylistItem = asyncHandler(async (req, res) => {
  const data = await adminService.addPlaylistItem({
    video_id: req.body?.video_id,
    active: req.body?.active,
    actorUser: req.user,
  });
  return res.status(201).json({ success: true, data });
});

const updatePlaylistItem = asyncHandler(async (req, res) => {
  const data = await adminService.updatePlaylistItem({
    id: req.params.id,
    active: req.body?.active,
    actorUser: req.user,
  });
  return res.status(200).json({ success: true, data });
});

const deletePlaylistItem = asyncHandler(async (req, res) => {
  const data = await adminService.deletePlaylistItem({ id: req.params.id, actorUser: req.user });
  return res.status(200).json({ success: true, data });
});

const getPlaybackHistory = asyncHandler(async (req, res) => {
  const data = await adminService.getPlaybackHistory(req.query.limit);
  return res.status(200).json({ success: true, data });
});

const getModerationHistory = asyncHandler(async (req, res) => {
  const data = await adminService.getModerationHistory(req.query.limit);
  return res.status(200).json({ success: true, data });
});

const getAuditLogs = asyncHandler(async (req, res) => {
  const data = await adminService.getAuditLogs({
    limit: req.query.limit,
    action: req.query.action,
    actor_type: req.query.actor_type,
  });
  return res.status(200).json({ success: true, data });
});

module.exports = {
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
};
