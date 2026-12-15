const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const { Server } = require('socket.io');
const { env } = require('../config/env');
const User = require('../models/User');

const EVENTS = {
  QUEUE_UPDATED: 'queue:updated',
  PLAYER_STATE: 'player:state',
  REQUEST_STATUS: 'request:status',
  ADMIN_REQUESTS: 'admin:requests',
};

function parseCookieHeader(cookieHeader = '') {
  const result = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}

function attachSocketHandlers(io) {
  io.use(async (socket, next) => {
    try {
      const authToken =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization?.startsWith('Bearer ')
          ? socket.handshake.headers.authorization.slice(7).trim()
          : null);

      if (authToken && env.jwtSecret) {
        try {
          const decoded = jwt.verify(authToken, env.jwtSecret);
          const user = await User.findById(decoded.id).select('-password').lean();
          if (user && user.status === 'ACTIVE' && ['STUDENT', 'ADMIN'].includes(user.role)) {
            socket.data.user = user;
          }
        } catch {
          // Invalid/expired token falls back to public socket
        }
      }

      const rawCookies = parseCookieHeader(socket.handshake.headers?.cookie);
      if (rawCookies.guest_id && env.cookieSecret) {
        const verifiedGuestId = cookieParser.signedCookie(rawCookies.guest_id, env.cookieSecret);
        if (verifiedGuestId && typeof verifiedGuestId === 'string') {
          socket.data.guestId = verifiedGuestId;
        }
      }

      next();
    } catch (err) {
      next(err);
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    if (user) {
      socket.join(`user:${String(user._id)}`);
      if (user.role === 'ADMIN') {
        socket.join('admin');
      }
    } else if (socket.data.guestId) {
      socket.join(`guest:${socket.data.guestId}`);
    }
  });
}

function initSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.clientUrl === '*' ? true : env.clientUrl.split(',').map((s) => s.trim()),
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
      credentials: true,
    },
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  attachSocketHandlers(io);
  return io;
}

const emitQueueUpdated = (io, queueData) => {
  if (!io) return;
  io.emit(EVENTS.QUEUE_UPDATED, { queue: queueData, timestamp: Date.now() });
};

const emitPlayerState = (io, payload) => {
  if (!io) return;
  io.emit(EVENTS.PLAYER_STATE, { ...payload, timestamp: Date.now() });
};

const emitRequestStatus = (
  io,
  { request_id, status, moderation_reason = null, user_id = null, guest_id = null, track = null }
) => {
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

const emitAdminRequests = (io, payload = {}) => {
  if (!io) return;
  io.to('admin').emit(EVENTS.ADMIN_REQUESTS, { ...payload, timestamp: Date.now() });
};

module.exports = {
  EVENTS,
  initSocketServer,
  attachSocketHandlers,
  emitQueueUpdated,
  emitPlayerState,
  emitRequestStatus,
  emitAdminRequests,
};
