const playbackService = require('../services/playbackService');

function handlePlaybackError(res, err) {
  if (err instanceof playbackService.PlaybackConflictError) {
    return res.status(err.statusCode).json({ success: false, message: err.message });
  }
  console.error('[playerController]', err);
  return res.status(500).json({ success: false, message: 'Playback operation failed.' });
}

// @desc  Get current Now Playing state
// @route GET /api/player/current
// @access Public
const getCurrent = async (_req, res) => {
  try {
    const state = await playbackService.getCurrentPlayerState();
    return res.status(200).json({ success: true, data: state });
  } catch (err) {
    return handlePlaybackError(res, err);
  }
};

// @desc  Start playback
// @route POST /api/player/play
// @access Admin
const play = async (req, res) => {
  try {
    const state = await playbackService.play(req.io, req.user);
    return res.status(200).json({ success: true, data: state });
  } catch (err) {
    return handlePlaybackError(res, err);
  }
};

// @desc  Pause playback
// @route POST /api/player/pause
// @access Admin
const pause = async (req, res) => {
  try {
    const state = await playbackService.pause(req.io, req.user);
    return res.status(200).json({ success: true, data: state });
  } catch (err) {
    return handlePlaybackError(res, err);
  }
};

// @desc  Resume playback
// @route POST /api/player/resume
// @access Admin
const resume = async (req, res) => {
  try {
    const state = await playbackService.resume(req.io, req.user);
    return res.status(200).json({ success: true, data: state });
  } catch (err) {
    return handlePlaybackError(res, err);
  }
};

// @desc  Skip current track and advance to next
// @route POST /api/player/skip
// @access Admin
const skip = async (req, res) => {
  try {
    const result = await playbackService.finishCurrentAndAdvance({
      io: req.io,
      outcome: 'SKIPPED',
      actorUser: req.user,
    });
    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    return handlePlaybackError(res, err);
  }
};

// @desc  Campus Player reports track ended -> mark PLAYED and Auto Next
// @route POST /api/player/ended
// @access Admin (Campus Player)
const reportEnded = async (req, res) => {
  try {
    const result = await playbackService.finishCurrentAndAdvance({
      io: req.io,
      outcome: 'PLAYED',
      actorUser: req.user,
    });
    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    return handlePlaybackError(res, err);
  }
};

// @desc  Campus Player reports playback error -> mark FAILED, log, and auto-skip
// @route POST /api/player/error
// @access Admin (Campus Player)
const reportError = async (req, res) => {
  try {
    const { code = null, message = 'YouTube embed playback error' } = req.body || {};
    const result = await playbackService.finishCurrentAndAdvance({
      io: req.io,
      outcome: 'FAILED',
      actorUser: req.user,
      errorCode: code,
      errorMessage: String(message),
    });
    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    return handlePlaybackError(res, err);
  }
};

module.exports = {
  getCurrent,
  play,
  pause,
  resume,
  skip,
  reportEnded,
  reportError,
};
