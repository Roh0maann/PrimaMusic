/**
 * Centralized Socket.IO event emitter utility.
 * Import req.io and call these helpers to keep event names consistent.
 */

const EVENTS = {
  QUEUE_UPDATED: 'queue_updated',
  NOW_PLAYING_CHANGED: 'now_playing_changed',
  REQUEST_STATUS_CHANGED: 'request_status_changed',
};

/**
 * Broadcast updated queue to all connected clients.
 * @param {import('socket.io').Server} io
 * @param {Array} queueData - serialized queue items
 */
const emitQueueUpdated = (io, queueData) => {
  io.emit(EVENTS.QUEUE_UPDATED, { queue: queueData, timestamp: Date.now() });
};

/**
 * Broadcast now-playing state change to all connected clients.
 * @param {import('socket.io').Server} io
 * @param {object} payload - { track, status, position_ms }
 */
const emitNowPlayingChanged = (io, payload) => {
  io.emit(EVENTS.NOW_PLAYING_CHANGED, { ...payload, timestamp: Date.now() });
};

/**
 * Broadcast a request status change (for the student's real-time feedback).
 * @param {import('socket.io').Server} io
 * @param {object} payload - { request_id, status }
 */
const emitRequestStatusChanged = (io, payload) => {
  io.emit(EVENTS.REQUEST_STATUS_CHANGED, { ...payload, timestamp: Date.now() });
};

module.exports = { EVENTS, emitQueueUpdated, emitNowPlayingChanged, emitRequestStatusChanged };
