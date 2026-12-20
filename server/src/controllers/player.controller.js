const playerService = require('../services/player.service');

const getCurrent = async (_req, res, next) => {
  try {
    const state = await playerService.getCurrentPlayerState();
    return res.status(200).json({ success: true, data: state });
  } catch (err) {
    return next(err);
  }
};

const play = async (req, res, next) => {
  try {
    const state = await playerService.play(req.io, req.user);
    return res.status(200).json({ success: true, data: state });
  } catch (err) {
    return next(err);
  }
};

const pause = async (req, res, next) => {
  try {
    const state = await playerService.pause(req.io, req.user);
    return res.status(200).json({ success: true, data: state });
  } catch (err) {
    return next(err);
  }
};

const resume = async (req, res, next) => {
  try {
    const state = await playerService.resume(req.io, req.user);
    return res.status(200).json({ success: true, data: state });
  } catch (err) {
    return next(err);
  }
};

const seek = async (req, res, next) => {
  try {
    const { seconds } = req.body || {};
    const state = await playerService.seek(req.io, seconds);
    return res.status(200).json({ success: true, data: state });
  } catch (err) {
    return next(err);
  }
};

const skip = async (req, res, next) => {
  try {
    const result = await playerService.finishCurrentAndAdvance({
      io: req.io,
      outcome: 'SKIPPED',
      actorUser: req.user,
    });
    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    return next(err);
  }
};

const reportEnded = async (req, res, next) => {
  try {
    const result = await playerService.finishCurrentAndAdvance({
      io: req.io,
      outcome: 'PLAYED',
      actorUser: req.user,
    });
    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    return next(err);
  }
};

const reportError = async (req, res, next) => {
  try {
    const { code = null, message = 'YouTube embed playback error' } = req.body || {};
    const result = await playerService.finishCurrentAndAdvance({
      io: req.io,
      outcome: 'FAILED',
      actorUser: req.user,
      errorCode: code,
      errorMessage: String(message),
    });
    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getCurrent,
  play,
  pause,
  resume,
  seek,
  skip,
  reportEnded,
  reportError,
};
