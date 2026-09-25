const SongRequest = require('../models/SongRequest');
const Track = require('../models/Track');
const Setting = require('../models/Setting');
const QueueItem = require('../models/QueueItem');
const { emitRequestStatusChanged } = require('../utils/socketEvents');

// ─── Validation Engine ────────────────────────────────────────────────────────

/**
 * Run all pre-request validations against settings rules.
 * Returns { valid: false, code, message } on failure, { valid: true } on pass.
 */
const validateRequest = async (userId, trackId, settings) => {
  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);

  // 1. Daily request limit
  const todayCount = await SongRequest.countDocuments({
    user_id: userId,
    created_at: { $gte: startOfDay },
    status: { $nin: ['CANCELLED', 'REJECTED'] },
  });

  if (todayCount >= settings.request_limit) {
    return {
      valid: false,
      code: 'LIMIT_REACHED',
      message: `Daily request limit of ${settings.request_limit} has been reached. Try again tomorrow.`,
    };
  }

  // 2. Cooldown check — user's most recent non-cancelled request
  const cooldownMs = settings.cooldown_duration * 60 * 1000;
  const lastRequest = await SongRequest.findOne({
    user_id: userId,
    status: { $nin: ['CANCELLED', 'REJECTED'] },
  }).sort({ created_at: -1 });

  if (lastRequest) {
    const elapsed = now - new Date(lastRequest.created_at);
    if (elapsed < cooldownMs) {
      const remaining = Math.ceil((cooldownMs - elapsed) / 60000);
      return {
        valid: false,
        code: 'COOLDOWN_ACTIVE',
        message: `Please wait ${remaining} more minute(s) before making another request.`,
      };
    }
  }

  // 3. Duplicate check — same track that is PENDING, QUEUED, or PLAYING
  const duplicate = await SongRequest.findOne({
    track_id: trackId,
    status: { $in: ['PENDING', 'NEEDS_REVIEW', 'APPROVED', 'QUEUED', 'PLAYING'] },
  });

  if (duplicate) {
    return {
      valid: false,
      code: 'DUPLICATE_REQUEST',
      message: 'This song is already pending or currently playing.',
    };
  }

  return { valid: true };
};

// ─── Controllers ─────────────────────────────────────────────────────────────

// @desc  Submit a new song request
// @route POST /api/requests
// @access Private (STUDENT)
const createRequest = async (req, res) => {
  try {
    const { provider_track_id, title, artist, album, cover, duration, explicit } = req.body;

    if (!provider_track_id || !title || !artist || !duration) {
      return res.status(400).json({ success: false, message: 'provider_track_id, title, artist, and duration are required.' });
    }

    // Upsert the track (find or create based on provider_track_id)
    let track = await Track.findOneAndUpdate(
      { provider_track_id },
      { provider_track_id, title, artist, album, cover, duration, explicit: explicit ?? false },
      { upsert: true, new: true }
    );

    // Fetch active settings (first document, or defaults)
    let settings = await Setting.findOne();
    if (!settings) {
      settings = await Setting.create({});
    }

    // Run validation engine
    const validation = await validateRequest(req.user._id, track._id, settings);
    if (!validation.valid) {
      return res.status(422).json({
        success: false,
        code: validation.code,
        message: validation.message,
      });
    }

    // Determine initial status based on moderation mode & explicit policy
    let initialStatus = 'PENDING';
    if (explicit && settings.explicit_policy === 'AUTO_REJECT') {
      initialStatus = 'REJECTED';
    } else if (explicit && settings.explicit_policy === 'MANUAL_REVIEW') {
      initialStatus = 'NEEDS_REVIEW';
    } else if (settings.moderation_mode === 'AUTO') {
      initialStatus = 'APPROVED';
    }

    const songRequest = await SongRequest.create({
      user_id: req.user._id,
      track_id: track._id,
      status: initialStatus,
    });

    // If auto-approved, add to queue immediately
    if (initialStatus === 'APPROVED') {
      const lastInQueue = await QueueItem.findOne({ status: 'QUEUED' }).sort({ position: -1 });
      const nextPosition = lastInQueue ? lastInQueue.position + 1 : 1;
      await QueueItem.create({ request_id: songRequest._id, track_id: track._id, position: nextPosition });
    }

    const populated = await SongRequest.findById(songRequest._id)
      .populate('track_id', 'title artist album cover duration')
      .lean();

    return res.status(201).json({ success: true, data: populated });
  } catch (err) {
    console.error('[requestController.createRequest]', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// @desc  Get current user's own requests
// @route GET /api/requests/my
// @access Private (STUDENT)
const getMyRequests = async (req, res) => {
  try {
    const requests = await SongRequest.find({ user_id: req.user._id })
      .populate('track_id', 'title artist album cover duration')
      .sort({ created_at: -1 })
      .lean();

    return res.status(200).json({ success: true, data: requests });
  } catch (err) {
    console.error('[requestController.getMyRequests]', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// @desc  Get all pending/needs_review requests (for Admin moderation panel)
// @route GET /api/requests
// @access Private (ADMIN, SUPER_ADMIN)
const getAllRequests = async (req, res) => {
  try {
    const { status } = req.query;
    const filter = status ? { status } : { status: { $in: ['PENDING', 'NEEDS_REVIEW'] } };

    const requests = await SongRequest.find(filter)
      .populate('user_id', 'name email student_id')
      .populate('track_id', 'title artist album cover duration explicit')
      .sort({ created_at: 1 })
      .lean();

    return res.status(200).json({ success: true, data: requests });
  } catch (err) {
    console.error('[requestController.getAllRequests]', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// @desc  Approve or Reject a request
// @route PATCH /api/requests/:id/moderate
// @access Private (ADMIN, SUPER_ADMIN)
const moderateRequest = async (req, res) => {
  try {
    const { action, reason } = req.body; // action: 'approve' | 'reject'

    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ success: false, message: "Action must be 'approve' or 'reject'." });
    }

    const songRequest = await SongRequest.findById(req.params.id);
    if (!songRequest) {
      return res.status(404).json({ success: false, message: 'Request not found.' });
    }

    if (!['PENDING', 'NEEDS_REVIEW'].includes(songRequest.status)) {
      return res.status(409).json({ success: false, message: 'Request has already been moderated.' });
    }

    if (action === 'approve') {
      songRequest.status = 'APPROVED';
      // Add to queue
      const lastInQueue = await QueueItem.findOne({ status: 'QUEUED' }).sort({ position: -1 });
      const nextPosition = lastInQueue ? lastInQueue.position + 1 : 1;
      await QueueItem.create({ request_id: songRequest._id, track_id: songRequest.track_id, position: nextPosition });
    } else {
      songRequest.status = 'REJECTED';
      songRequest.moderation_reason = reason || 'Rejected by admin.';
    }

    await songRequest.save();

    // Real-time notification to students
    emitRequestStatusChanged(req.io, {
      request_id: songRequest._id,
      status: songRequest.status,
      user_id: songRequest.user_id,
    });

    return res.status(200).json({ success: true, data: songRequest });
  } catch (err) {
    console.error('[requestController.moderateRequest]', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

module.exports = { createRequest, getMyRequests, getAllRequests, moderateRequest };
