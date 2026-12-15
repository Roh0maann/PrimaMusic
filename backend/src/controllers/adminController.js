const mongoose = require('mongoose');
const SongRequest = require('../models/SongRequest');
const QueueItem = require('../models/QueueItem');
const ModerationLog = require('../models/ModerationLog');
const Setting = require('../models/Setting');
const Blacklist = require('../models/Blacklist');
const PlaylistItem = require('../models/PlaylistItem');
const PlaybackHistory = require('../models/PlaybackHistory');
const AuditLog = require('../models/AuditLog');
const Track = require('../models/Track');
const { logAudit } = require('../utils/auditLogger');
const { getActiveSettings } = require('../services/requestValidationService');
const { getPopulatedWaitingQueue, enqueueApprovedRequest } = require('./requestController');
const {
  getMusicProvider,
  isValidVideoId,
  ProviderValidationError,
  ProviderNotFoundError,
  ProviderTimeoutError,
  ProviderUpstreamError,
} = require('../providers/YouTubeProvider');
const {
  emitQueueUpdated,
  emitRequestStatus,
  emitAdminRequests,
} = require('../utils/socketEvents');

// ─── Moderation ───────────────────────────────────────────────────────────────

// @desc  List requests for admin moderation
// @route GET /api/admin/requests
// @access Admin
const getAdminRequests = async (req, res) => {
  try {
    const { status } = req.query;
    const filter = status
      ? { status: String(status).toUpperCase() }
      : { status: { $in: ['PENDING', 'NEEDS_REVIEW'] } };

    const requests = await SongRequest.find(filter)
      .populate('user_id', 'name email student_id')
      .populate('track_id', 'video_id title channel thumbnail duration embeddable age_limit provider')
      .sort({ created_at: 1 })
      .lean();

    return res.status(200).json({ success: true, data: requests });
  } catch (err) {
    console.error('[adminController.getAdminRequests]', err);
    return res.status(500).json({ success: false, message: 'Failed to load requests.' });
  }
};

// @desc  Approve a request and add it to the queue
// @route POST /api/admin/requests/:id/approve
// @access Admin
const approveRequest = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Request not found.' });
    }

    const songRequest = await SongRequest.findById(req.params.id).populate(
      'track_id',
      'video_id title channel thumbnail duration'
    );
    if (!songRequest) {
      return res.status(404).json({ success: false, message: 'Request not found.' });
    }

    if (!['PENDING', 'NEEDS_REVIEW'].includes(songRequest.status)) {
      return res.status(409).json({ success: false, message: 'Request has already been moderated.' });
    }

    const reason = req.body?.reason ? String(req.body.reason).trim() : null;
    songRequest.status = 'APPROVED';
    songRequest.moderation_reason = reason;
    await songRequest.save();

    await enqueueApprovedRequest(songRequest);

    await ModerationLog.create({
      request_id: songRequest._id,
      moderator_id: req.user._id,
      action: 'APPROVE',
      reason,
    });

    await logAudit({
      actor_id: req.user._id,
      actor_type: 'ADMIN',
      action: 'APPROVE',
      target: songRequest._id.toString(),
      detail: { video_id: songRequest.track_id?.video_id, reason },
    });

    const queue = await getPopulatedWaitingQueue();
    emitQueueUpdated(req.io, queue);
    emitRequestStatus(req.io, {
      request_id: songRequest._id,
      status: songRequest.status,
      moderation_reason: songRequest.moderation_reason,
      user_id: songRequest.user_id,
      guest_id: songRequest.guest_id,
      track: songRequest.track_id,
    });
    emitAdminRequests(req.io, { action: 'APPROVED', request_id: songRequest._id });

    return res.status(200).json({ success: true, data: songRequest });
  } catch (err) {
    console.error('[adminController.approveRequest]', err);
    return res.status(500).json({ success: false, message: 'Failed to approve request.' });
  }
};

// @desc  Reject a request with reason
// @route POST /api/admin/requests/:id/reject
// @access Admin
const rejectRequest = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Request not found.' });
    }

    const songRequest = await SongRequest.findById(req.params.id).populate(
      'track_id',
      'video_id title channel thumbnail duration'
    );
    if (!songRequest) {
      return res.status(404).json({ success: false, message: 'Request not found.' });
    }

    if (!['PENDING', 'NEEDS_REVIEW'].includes(songRequest.status)) {
      return res.status(409).json({ success: false, message: 'Request has already been moderated.' });
    }

    const reason = req.body?.reason ? String(req.body.reason).trim() : 'Ditolak oleh Admin.';
    songRequest.status = 'REJECTED';
    songRequest.moderation_reason = reason;
    await songRequest.save();

    await ModerationLog.create({
      request_id: songRequest._id,
      moderator_id: req.user._id,
      action: 'REJECT',
      reason,
    });

    await logAudit({
      actor_id: req.user._id,
      actor_type: 'ADMIN',
      action: 'REJECT',
      target: songRequest._id.toString(),
      detail: { video_id: songRequest.track_id?.video_id, reason },
    });

    emitRequestStatus(req.io, {
      request_id: songRequest._id,
      status: songRequest.status,
      moderation_reason: songRequest.moderation_reason,
      user_id: songRequest.user_id,
      guest_id: songRequest.guest_id,
      track: songRequest.track_id,
    });
    emitAdminRequests(req.io, { action: 'REJECTED', request_id: songRequest._id });

    return res.status(200).json({ success: true, data: songRequest });
  } catch (err) {
    console.error('[adminController.rejectRequest]', err);
    return res.status(500).json({ success: false, message: 'Failed to reject request.' });
  }
};

// ─── Settings ─────────────────────────────────────────────────────────────────

const ALLOWED_SETTING_FIELDS = [
  'guest_request_limit',
  'student_request_limit',
  'guest_cooldown_minutes',
  'student_cooldown_minutes',
  'recently_played_minutes',
  'max_track_duration_seconds',
  'moderation_mode',
  'age_restricted_policy',
  'request_status',
  'schedule',
];

const getSettings = async (_req, res) => {
  try {
    const settings = await getActiveSettings();
    return res.status(200).json({ success: true, data: settings });
  } catch (err) {
    console.error('[adminController.getSettings]', err);
    return res.status(500).json({ success: false, message: 'Failed to load settings.' });
  }
};

const updateSettings = async (req, res) => {
  try {
    const settings = await getActiveSettings();
    const updates = {};

    for (const key of ALLOWED_SETTING_FIELDS) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ success: false, message: 'No valid setting fields provided.' });
    }

    Object.assign(settings, updates);
    await settings.validate();
    await settings.save();

    await logAudit({
      actor_id: req.user._id,
      actor_type: 'ADMIN',
      action: 'SETTING_UPDATE',
      target: settings._id.toString(),
      detail: updates,
    });

    return res.status(200).json({ success: true, data: settings });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: err.message });
    }
    console.error('[adminController.updateSettings]', err);
    return res.status(500).json({ success: false, message: 'Failed to update settings.' });
  }
};

// ─── Blacklists ───────────────────────────────────────────────────────────────

const getBlacklists = async (_req, res) => {
  try {
    const items = await Blacklist.find({})
      .populate('created_by', 'name email')
      .sort({ created_at: -1 })
      .lean();
    return res.status(200).json({ success: true, data: items });
  } catch (err) {
    console.error('[adminController.getBlacklists]', err);
    return res.status(500).json({ success: false, message: 'Failed to load blacklists.' });
  }
};

const createBlacklist = async (req, res) => {
  try {
    const { type, reference_id, name, reason } = req.body || {};
    if (!['VIDEO', 'CHANNEL', 'KEYWORD'].includes(type)) {
      return res.status(400).json({ success: false, message: "Type must be 'VIDEO', 'CHANNEL', or 'KEYWORD'." });
    }
    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: 'Name / keyword is required.' });
    }
    if (type === 'VIDEO' && !isValidVideoId(reference_id)) {
      return res.status(400).json({ success: false, message: 'Valid 11-char reference_id (video_id) is required for VIDEO blacklist.' });
    }

    const item = await Blacklist.create({
      type,
      reference_id: reference_id ? String(reference_id).trim() : null,
      name: String(name).trim(),
      reason: reason ? String(reason).trim() : '',
      created_by: req.user._id,
    });

    await logAudit({
      actor_id: req.user._id,
      actor_type: 'ADMIN',
      action: 'BLACKLIST_ADD',
      target: item._id.toString(),
      detail: { type: item.type, reference_id: item.reference_id, name: item.name, reason: item.reason },
    });

    return res.status(201).json({ success: true, data: item });
  } catch (err) {
    console.error('[adminController.createBlacklist]', err);
    return res.status(500).json({ success: false, message: 'Failed to create blacklist entry.' });
  }
};

const deleteBlacklist = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Blacklist entry not found.' });
    }
    const item = await Blacklist.findByIdAndDelete(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Blacklist entry not found.' });
    }

    await logAudit({
      actor_id: req.user._id,
      actor_type: 'ADMIN',
      action: 'BLACKLIST_REMOVE',
      target: item._id.toString(),
      detail: { type: item.type, name: item.name },
    });

    return res.status(200).json({ success: true, data: item });
  } catch (err) {
    console.error('[adminController.deleteBlacklist]', err);
    return res.status(500).json({ success: false, message: 'Failed to delete blacklist entry.' });
  }
};

// ─── Campus Playlist ──────────────────────────────────────────────────────────

async function resolveOrCreateTrackByVideoId(videoId) {
  let track = await Track.findOne({ video_id: videoId });
  if (track) return track;

  const meta = await getMusicProvider().getTrackMetadata(videoId);
  if (meta.is_unavailable || meta.is_live || !meta.embeddable) {
    throw new ProviderValidationError('Video must be available, non-live, and embeddable.');
  }

  track = await Track.findOneAndUpdate(
    { video_id: meta.video_id },
    {
      video_id: meta.video_id,
      title: meta.title,
      channel: meta.channel,
      thumbnail: meta.thumbnail,
      duration: meta.duration,
      embeddable: meta.embeddable,
      age_limit: meta.age_limit,
      provider: 'youtube',
      fetched_at: new Date(),
    },
    { upsert: true, returnDocument: 'after' }
  );
  return track;
}

const getPlaylist = async (_req, res) => {
  try {
    const items = await PlaylistItem.find({})
      .populate('track_id', 'video_id title channel thumbnail duration embeddable')
      .populate('added_by', 'name email')
      .sort({ created_at: 1 })
      .lean();
    return res.status(200).json({ success: true, data: items });
  } catch (err) {
    console.error('[adminController.getPlaylist]', err);
    return res.status(500).json({ success: false, message: 'Failed to load Campus Playlist.' });
  }
};

const addPlaylistItem = async (req, res) => {
  try {
    const { video_id, active = true } = req.body || {};
    if (!isValidVideoId(video_id)) {
      return res.status(400).json({ success: false, message: 'Valid YouTube video_id is required.' });
    }

    const track = await resolveOrCreateTrackByVideoId(video_id);
    const existing = await PlaylistItem.findOne({ track_id: track._id });
    if (existing) {
      return res.status(409).json({ success: false, message: 'Track is already in Campus Playlist.' });
    }

    const item = await PlaylistItem.create({
      track_id: track._id,
      added_by: req.user._id,
      active: Boolean(active),
    });

    await logAudit({
      actor_id: req.user._id,
      actor_type: 'ADMIN',
      action: 'PLAYLIST_ADD',
      target: item._id.toString(),
      detail: { video_id: track.video_id, title: track.title },
    });

    const populated = await PlaylistItem.findById(item._id)
      .populate('track_id', 'video_id title channel thumbnail duration embeddable')
      .lean();

    return res.status(201).json({ success: true, data: populated });
  } catch (err) {
    if (
      err instanceof ProviderValidationError ||
      err instanceof ProviderNotFoundError ||
      err instanceof ProviderTimeoutError ||
      err instanceof ProviderUpstreamError
    ) {
      return res.status(err.statusCode).json({ success: false, message: err.message });
    }
    console.error('[adminController.addPlaylistItem]', err);
    return res.status(500).json({ success: false, message: 'Failed to add playlist item.' });
  }
};

const updatePlaylistItem = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Playlist item not found.' });
    }
    const item = await PlaylistItem.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Playlist item not found.' });
    }
    if (req.body.active !== undefined) {
      item.active = Boolean(req.body.active);
    }
    await item.save();

    await logAudit({
      actor_id: req.user._id,
      actor_type: 'ADMIN',
      action: 'PLAYLIST_UPDATE',
      target: item._id.toString(),
      detail: { active: item.active },
    });

    return res.status(200).json({ success: true, data: item });
  } catch (err) {
    console.error('[adminController.updatePlaylistItem]', err);
    return res.status(500).json({ success: false, message: 'Failed to update playlist item.' });
  }
};

const deletePlaylistItem = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Playlist item not found.' });
    }
    const item = await PlaylistItem.findByIdAndDelete(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Playlist item not found.' });
    }

    await logAudit({
      actor_id: req.user._id,
      actor_type: 'ADMIN',
      action: 'PLAYLIST_REMOVE',
      target: item._id.toString(),
    });

    return res.status(200).json({ success: true, data: item });
  } catch (err) {
    console.error('[adminController.deletePlaylistItem]', err);
    return res.status(500).json({ success: false, message: 'Failed to remove playlist item.' });
  }
};

// ─── History & Audit Logs ─────────────────────────────────────────────────────

const getPlaybackHistory = async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const history = await PlaybackHistory.find({})
      .populate('track_id', 'video_id title channel thumbnail duration')
      .populate('requested_by_user', 'name email student_id')
      .sort({ started_at: -1 })
      .limit(limit)
      .lean();
    return res.status(200).json({ success: true, data: history });
  } catch (err) {
    console.error('[adminController.getPlaybackHistory]', err);
    return res.status(500).json({ success: false, message: 'Failed to load playback history.' });
  }
};

const getModerationHistory = async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const logs = await ModerationLog.find({})
      .populate({
        path: 'request_id',
        select: 'user_id guest_id status track_id',
        populate: { path: 'track_id', select: 'video_id title channel' },
      })
      .populate('moderator_id', 'name email')
      .sort({ created_at: -1 })
      .limit(limit)
      .lean();
    return res.status(200).json({ success: true, data: logs });
  } catch (err) {
    console.error('[adminController.getModerationHistory]', err);
    return res.status(500).json({ success: false, message: 'Failed to load moderation history.' });
  }
};

const getAuditLogs = async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 100, 300);
    const filter = {};
    if (req.query.action) filter.action = String(req.query.action);
    if (req.query.actor_type) filter.actor_type = String(req.query.actor_type);

    const logs = await AuditLog.find(filter)
      .populate('actor_id', 'name email role')
      .sort({ created_at: -1 })
      .limit(limit)
      .lean();
    return res.status(200).json({ success: true, data: logs });
  } catch (err) {
    console.error('[adminController.getAuditLogs]', err);
    return res.status(500).json({ success: false, message: 'Failed to load audit logs.' });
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
  resolveOrCreateTrackByVideoId,
};
