const queueService = require('../services/queue.service');
const asyncHandler = require('../utils/asyncHandler');

const getQueue = asyncHandler(async (_req, res) => {
  const queue = await queueService.getWaitingQueue();
  return res.status(200).json({ success: true, data: queue });
});

const addToQueueManual = asyncHandler(async (req, res) => {
  const created = await queueService.manualAddTrack({
    videoId: req.body?.video_id,
    priority: req.body?.priority,
    actorUser: req.user,
    io: req.io,
  });
  return res.status(201).json({ success: true, data: created });
});

const reorderQueue = asyncHandler(async (req, res) => {
  const queue = await queueService.reorderQueue({
    orderedIds: req.body?.ordered_ids,
    actorUser: req.user,
    io: req.io,
  });
  return res.status(200).json({ success: true, data: queue });
});

const updateQueueItem = asyncHandler(async (req, res) => {
  const queue = await queueService.updateQueueItem({
    id: req.params.id,
    position: req.body?.position,
    priority: req.body?.priority,
    status: req.body?.status,
    action: req.body?.action,
    actorUser: req.user,
    io: req.io,
  });
  return res.status(200).json({ success: true, data: queue });
});

const removeFromQueue = asyncHandler(async (req, res) => {
  const queue = await queueService.removeQueueItem({
    id: req.params.id,
    actorUser: req.user,
    io: req.io,
  });
  return res.status(200).json({ success: true, data: queue });
});

module.exports = {
  getQueue,
  addToQueueManual,
  reorderQueue,
  updateQueueItem,
  removeFromQueue,
};
