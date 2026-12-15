const requestService = require('../services/request.service');

const getQuota = async (req, res, next) => {
  try {
    const quota = await requestService.getQuotaForIdentity(req.identity);
    return res.status(200).json({ success: true, data: quota });
  } catch (err) {
    return next(err);
  }
};

const createRequest = async (req, res, next) => {
  try {
    const data = await requestService.createSongRequest({
      identity: req.identity,
      videoId: req.body?.video_id,
      io: req.io,
    });
    return res.status(201).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
};

const getMyRequests = async (req, res, next) => {
  try {
    const data = await requestService.getMyRequests(req.identity);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
};

const getRequestById = async (req, res, next) => {
  try {
    const data = await requestService.getRequestById({
      id: req.params.id,
      identity: req.identity,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
};

const cancelRequest = async (req, res, next) => {
  try {
    const data = await requestService.cancelRequest({
      id: req.params.id,
      identity: req.identity,
      io: req.io,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getQuota,
  createRequest,
  getMyRequests,
  getRequestById,
  cancelRequest,
};
