const queueService = require('../services/queue.service');

const getQueue = async (_req, res, next) => {
  try {
    const queue = await queueService.getWaitingQueue();
    return res.status(200).json({ success: true, data: queue });
  } catch (err) {
    return next(err);
  }
};

const addToQueueManual = async (req, res, next) => {
  try {
    const created = await queueService.manualAddTrack({
      videoId: req.body?.video_id,
      priority: req.body?.priority,
      actorUser: req.user,
      io: req.io,
    });
    return res.status(201).json({ success: true, data: created });
  } catch (err) {
    return next(err);
  }
};

const reorderQueue = async (req, res, next) => {
  try {
    const queue = await queueService.reorderQueue({
      orderedIds: req.body?.ordered_ids,
      actorUser: req.user,
      io: req.io,
    });
    return res.status(200).json({ success: true, data: queue });
  } catch (err) {
    return next(err);
  }
};

const updateQueueItem = async (req, res, next) => {
  try {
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
  } catch (err) {
    return next(err);
  }
};

const removeFromQueue = async (req, res, next) => {
  try {
    const queue = await queueService.removeQueueItem({
      id: req.params.id,
      actorUser: req.user,
      io: req.io,
    });
    return res.status(200).json({ success: true, data: queue });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getQueue,
  addToQueueManual,
  reorderQueue,
  updateQueueItem,
  removeFromQueue,
};
