const dotenv = require('dotenv');
if (require.main === module) {
  dotenv.config();
}

const http = require('http');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const { Server } = require('socket.io');

const connectDB = require('./config/db');
const createApp = require('./app');
const User = require('./models/User');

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
  const cookieSecret = process.env.COOKIE_SECRET || process.env.JWT_SECRET;

  io.use(async (socket, next) => {
    try {
      const authToken =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization?.startsWith('Bearer ')
          ? socket.handshake.headers.authorization.slice(7).trim()
          : null);

      if (authToken && process.env.JWT_SECRET) {
        try {
          const decoded = jwt.verify(authToken, process.env.JWT_SECRET);
          const user = await User.findById(decoded.id).select('-password').lean();
          if (user && user.status === 'ACTIVE' && ['STUDENT', 'ADMIN'].includes(user.role)) {
            socket.data.user = user;
          }
        } catch {
          // Invalid/expired token falls back to public socket (cannot access admin room)
        }
      }

      const rawCookies = parseCookieHeader(socket.handshake.headers?.cookie);
      if (rawCookies.guest_id && cookieSecret) {
        const verifiedGuestId = cookieParser.signedCookie(rawCookies.guest_id, cookieSecret);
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

    socket.on('disconnect', () => {
      // Connection closed
    });
  });
}

function createServer() {
  const app = createApp();
  const server = http.createServer(app);
  const clientOrigin = process.env.CLIENT_URL || 'http://localhost:5173';

  const io = new Server(server, {
    cors: {
      origin: clientOrigin === '*' ? true : clientOrigin.split(',').map((s) => s.trim()),
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
      credentials: true,
    },
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  app.set('io', io);
  attachSocketHandlers(io);

  return { app, server, io };
}

if (require.main === module) {
  connectDB();
  const { server } = createServer();
  const PORT = process.env.PORT || 5000;
  server.listen(PORT, () => {
    console.log(`[Server] Running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  });
}

module.exports = { createServer, attachSocketHandlers };
