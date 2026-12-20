const requestService = require('../services/request.service');
const quotaService = require('../services/quota.service');
const asyncHandler = require('../utils/asyncHandler');

const getQuota = asyncHandler(async (req, res) => {
  const quota = await quotaService.getQuotaForIdentity(req.identity);
  return res.status(200).json({ success: true, data: quota });
});

const createRequest = asyncHandler(async (req, res) => {
  const data = await requestService.createSongRequest({
    identity: req.identity,
    videoId: req.body?.video_id,
    io: req.io,
  });
  return res.status(201).json({ success: true, data });
});

const getMyRequests = asyncHandler(async (req, res) => {
  const data = await requestService.getMyRequests(req.identity);
  return res.status(200).json({ success: true, data });
});

const getRequestById = asyncHandler(async (req, res) => {
  const data = await requestService.getRequestById({
    id: req.params.id,
    identity: req.identity,
  });
  return res.status(200).json({ success: true, data });
});

const cancelRequest = asyncHandler(async (req, res) => {
  const data = await requestService.cancelRequest({
    id: req.params.id,
    identity: req.identity,
    io: req.io,
  });
  return res.status(200).json({ success: true, data });
});

module.exports = {
  getQuota,
  createRequest,
  getMyRequests,
  getRequestById,
  cancelRequest,
};
