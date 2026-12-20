const mongoose = require('mongoose');
const Blacklist = require('../models/Blacklist');
const PlaylistItem = require('../models/PlaylistItem');
const PlaybackHistory = require('../models/PlaybackHistory');
const ModerationLog = require('../models/ModerationLog');
const AuditLog = require('../models/AuditLog');
const AppError = require('../utils/appError');
const { logAudit } = require('../utils/auditLogger');
const { getActiveSettings } = require('./setting.service');
const { resolveOrCreateTrackByVideoId } = require('./queue.service');
const { isValidVideoId } = require('./ytdlp.service');

const ALLOWED_SETTING_FIELDS = [
  'guest_request_limit',
  'student_request_limit',
  'guest_cooldown_minutes',
  'student_cooldown_minutes',
  'recently_played_minutes',
  'max_track_duration_seconds',
  'max_queue_length',
  'moderation_mode',
  'age_restricted_policy',
  'request_status',
  'schedule',
];

async function getSettings() {
  return getActiveSettings();
}

async function updateSettings({ body, actorUser }) {
  const settings = await getActiveSettings();
  const updates = {};

  for (const key of ALLOWED_SETTING_FIELDS) {
    if (body[key] !== undefined) {
      updates[key] = body[key];
    }
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError(400, 'No valid setting fields provided.', 'INVALID_SETTINGS');
  }

  Object.assign(settings, updates);
  try {
    await settings.validate();
  } catch (err) {
    throw new AppError(400, err.message, 'VALIDATION_ERROR');
  }
  await settings.save();

  await logAudit({
    actor_id: actorUser._id,
    actor_type: 'ADMIN',
    action: 'SETTING_UPDATE',
    target: settings._id.toString(),
    detail: updates,
  });

  return settings;
}

async function getBlacklists() {
  return Blacklist.find({})
    .populate('created_by', 'name email')
    .sort({ created_at: -1 })
    .lean();
}

async function createBlacklist({ type, reference_id, name, reason, actorUser }) {
  if (!['VIDEO', 'CHANNEL', 'KEYWORD'].includes(type)) {
    throw new AppError(400, "Type must be 'VIDEO', 'CHANNEL', or 'KEYWORD'.", 'INVALID_TYPE');
  }
  if (!name || !String(name).trim()) {
    throw new AppError(400, 'Name / keyword is required.', 'MISSING_NAME');
  }
  if (type === 'VIDEO' && !isValidVideoId(reference_id)) {
    throw new AppError(
      400,
      'Valid 11-char reference_id (video_id) is required for VIDEO blacklist.',
      'INVALID_VIDEO_ID'
    );
  }

  const item = await Blacklist.create({
    type,
    reference_id: reference_id ? String(reference_id).trim() : null,
    name: String(name).trim(),
    reason: reason ? String(reason).trim() : '',
    created_by: actorUser._id,
  });

  await logAudit({
    actor_id: actorUser._id,
    actor_type: 'ADMIN',
    action: 'BLACKLIST_ADD',
    target: item._id.toString(),
    detail: {
      type: item.type,
      reference_id: item.reference_id,
      name: item.name,
      reason: item.reason,
    },
  });

  return item;
}

async function deleteBlacklist({ id, actorUser }) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(404, 'Blacklist entry not found.', 'NOT_FOUND');
  }
  const item = await Blacklist.findByIdAndDelete(id);
  if (!item) {
    throw new AppError(404, 'Blacklist entry not found.', 'NOT_FOUND');
  }

  await logAudit({
    actor_id: actorUser._id,
    actor_type: 'ADMIN',
    action: 'BLACKLIST_REMOVE',
    target: item._id.toString(),
    detail: { type: item.type, name: item.name },
  });

  return item;
}

async function getPlaylist() {
  return PlaylistItem.find({})
    .populate('track_id', 'video_id title channel thumbnail duration embeddable')
    .populate('added_by', 'name email')
    .sort({ created_at: 1 })
    .lean();
}

async function addPlaylistItem({ video_id, active = true, actorUser }) {
  if (!isValidVideoId(video_id)) {
    throw new AppError(400, 'Valid YouTube video_id is required.', 'INVALID_VIDEO_ID');
  }

  const track = await resolveOrCreateTrackByVideoId(video_id);
  const existing = await PlaylistItem.findOne({ track_id: track._id });
  if (existing) {
    throw new AppError(409, 'Track is already in Campus Playlist.', 'DUPLICATE_PLAYLIST_ITEM');
  }

  const item = await PlaylistItem.create({
    track_id: track._id,
    added_by: actorUser._id,
    active: Boolean(active),
  });

  await logAudit({
    actor_id: actorUser._id,
    actor_type: 'ADMIN',
    action: 'PLAYLIST_ADD',
    target: item._id.toString(),
    detail: { video_id: track.video_id, title: track.title },
  });

  return PlaylistItem.findById(item._id)
    .populate('track_id', 'video_id title channel thumbnail duration embeddable')
    .lean();
}

async function updatePlaylistItem({ id, active, actorUser }) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(404, 'Playlist item not found.', 'NOT_FOUND');
  }
  const item = await PlaylistItem.findById(id);
  if (!item) {
    throw new AppError(404, 'Playlist item not found.', 'NOT_FOUND');
  }
  if (active !== undefined) {
    item.active = Boolean(active);
  }
  await item.save();

  await logAudit({
    actor_id: actorUser._id,
    actor_type: 'ADMIN',
    action: 'PLAYLIST_UPDATE',
    target: item._id.toString(),
    detail: { active: item.active },
  });

  return item;
}

async function deletePlaylistItem({ id, actorUser }) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(404, 'Playlist item not found.', 'NOT_FOUND');
  }
  const item = await PlaylistItem.findByIdAndDelete(id);
  if (!item) {
    throw new AppError(404, 'Playlist item not found.', 'NOT_FOUND');
  }

  await logAudit({
    actor_id: actorUser._id,
    actor_type: 'ADMIN',
    action: 'PLAYLIST_REMOVE',
    target: item._id.toString(),
  });

  return item;
}

async function getPlaybackHistory(limit = 50) {
  const safeLimit = Math.min(Number(limit) || 50, 200);
  return PlaybackHistory.find({})
    .populate('track_id', 'video_id title channel thumbnail duration')
    .populate('requested_by_user', 'name email student_id')
    .sort({ started_at: -1 })
    .limit(safeLimit)
    .lean();
}

async function getModerationHistory(limit = 50) {
  const safeLimit = Math.min(Number(limit) || 50, 200);
  return ModerationLog.find({})
    .populate({
      path: 'request_id',
      select: 'user_id guest_id status track_id',
      populate: { path: 'track_id', select: 'video_id title channel' },
    })
    .populate('moderator_id', 'name email')
    .sort({ created_at: -1 })
    .limit(safeLimit)
    .lean();
}

async function getAuditLogs({ limit = 100, action, actor_type } = {}) {
  const safeLimit = Math.min(Number(limit) || 100, 300);
  const filter = {};
  if (action) filter.action = String(action);
  if (actor_type) filter.actor_type = String(actor_type);

  return AuditLog.find(filter)
    .populate('actor_id', 'name email role')
    .sort({ created_at: -1 })
    .limit(safeLimit)
    .lean();
}

module.exports = {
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
