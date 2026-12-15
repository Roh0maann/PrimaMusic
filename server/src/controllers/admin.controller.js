const requestService = require('../services/request.service');
const adminService = require('../services/admin.service');

const getAdminRequests = async (req, res, next) => {
  try {
    const data = await requestService.listModerationRequests(req.query.status);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
};

const approveRequest = async (req, res, next) => {
  try {
    const data = await requestService.approveRequest({
      id: req.params.id,
      reason: req.body?.reason,
      actorUser: req.user,
      io: req.io,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
};

const rejectRequest = async (req, res, next) => {
  try {
    const data = await requestService.rejectRequest({
      id: req.params.id,
      reason: req.body?.reason,
      actorUser: req.user,
      io: req.io,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
};

const getSettings = async (_req, res, next) => {
  try {
    const data = await adminService.getSettings();
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
};

const updateSettings = async (req, res, next) => {
  try {
    const data = await adminService.updateSettings({ body: req.body || {}, actorUser: req.user });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
};

const getBlacklists = async (_req, res, next) => {
  try {
    const data = await adminService.getBlacklists();
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
};

const createBlacklist = async (req, res, next) => {
  try {
    const data = await adminService.createBlacklist({ ...req.body, actorUser: req.user });
    return res.status(201).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
};

const deleteBlacklist = async (req, res, next) => {
  try {
    const data = await adminService.deleteBlacklist({ id: req.params.id, actorUser: req.user });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
};

const getPlaylist = async (_req, res, next) => {
  try {
    const data = await adminService.getPlaylist();
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
};

const addPlaylistItem = async (req, res, next) => {
  try {
    const data = await adminService.addPlaylistItem({
      video_id: req.body?.video_id,
      active: req.body?.active,
      actorUser: req.user,
    });
    return res.status(201).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
};

const updatePlaylistItem = async (req, res, next) => {
  try {
    const data = await adminService.updatePlaylistItem({
      id: req.params.id,
      active: req.body?.active,
      actorUser: req.user,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
};

const deletePlaylistItem = async (req, res, next) => {
  try {
    const data = await adminService.deletePlaylistItem({ id: req.params.id, actorUser: req.user });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
};

const getPlaybackHistory = async (req, res, next) => {
  try {
    const data = await adminService.getPlaybackHistory(req.query.limit);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
};

const getModerationHistory = async (req, res, next) => {
  try {
    const data = await adminService.getModerationHistory(req.query.limit);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
};

const getAuditLogs = async (req, res, next) => {
  try {
    const data = await adminService.getAuditLogs({
      limit: req.query.limit,
      action: req.query.action,
      actor_type: req.query.actor_type,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
};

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
