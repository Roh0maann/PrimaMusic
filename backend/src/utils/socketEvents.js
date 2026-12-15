/**
 * Centralized Socket.IO event emitter utility per SDS Section 3.6.
 */

const EVENTS = {
  QUEUE_UPDATED: 'queue:updated',
  PLAYER_STATE: 'player:state',
  REQUEST_STATUS: 'request:status',
  ADMIN_REQUESTS: 'admin:requests',
};

const emitQueueUpdated = (io, queueData) => {
  if (!io) return;
  io.emit(EVENTS.QUEUE_UPDATED, { queue: queueData, timestamp: Date.now() });
};

const emitPlayerState = (io, payload) => {
  if (!io) return;
  io.emit(EVENTS.PLAYER_STATE, { ...payload, timestamp: Date.now() });
};

/**
 * Emit request status change only to the owner's private room.
 */
const emitRequestStatus = (io, { request_id, status, moderation_reason = null, user_id = null, guest_id = null, track = null }) => {
  if (!io) return;
  const payload = {
    request_id,
    status,
    moderation_reason,
    track,
    timestamp: Date.now(),
  };

  if (user_id) {
    io.to(`user:${String(user_id)}`).emit(EVENTS.REQUEST_STATUS, payload);
  } else if (guest_id) {
    io.to(`guest:${String(guest_id)}`).emit(EVENTS.REQUEST_STATUS, payload);
  }
};

/**
 * Emit moderation queue update only to authenticated ADMIN sockets.
 */
const emitAdminRequests = (io, payload = {}) => {
  if (!io) return;
  io.to('admin').emit(EVENTS.ADMIN_REQUESTS, { ...payload, timestamp: Date.now() });
};

module.exports = {
  EVENTS,
  emitQueueUpdated,
  emitPlayerState,
  emitRequestStatus,
  emitAdminRequests,
};
