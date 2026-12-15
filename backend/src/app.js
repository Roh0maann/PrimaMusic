const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');

function createApp(io = null) {
  const app = express();

  app.set('io', io);
  app.set('trust proxy', 1);

  const clientOrigin = process.env.CLIENT_URL || 'http://localhost:5173';
  app.use(
    cors({
      origin: clientOrigin === '*' ? true : clientOrigin.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser(process.env.COOKIE_SECRET || process.env.JWT_SECRET));

  // Attach io instance to every request so controllers can broadcast real-time updates
  app.use((req, _res, next) => {
    req.io = app.get('io');
    next();
  });

  // ─── Routes (SRS/SDS v2.0 Section 3.7) ─────────────────────────────────────
  app.use('/api/auth', require('./routes/authRoutes'));
  app.use('/api/guest', require('./routes/guestRoutes'));
  app.use('/api/quota', require('./routes/quotaRoutes'));
  app.use('/api/music', require('./routes/musicRoutes'));
  app.use('/api/requests', require('./routes/requestRoutes'));
  app.use('/api/queue', require('./routes/queueRoutes'));
  app.use('/api/player', require('./routes/playerRoutes'));
  app.use('/api/admin', require('./routes/adminRoutes'));

  // Health check
  app.get('/api/health', (_req, res) =>
    res.json({ status: 'ok', uptime: process.uptime(), version: '2.0.0' })
  );

  // ─── 404 fallback ──────────────────────────────────────────────────────────
  app.use((_req, res) => res.status(404).json({ success: false, message: 'Route not found.' }));

  // ─── Global error handler (never leaks stack traces to client) ─────────────
  app.use((err, _req, res, _next) => {
    console.error('[GlobalError]', err);
    res.status(500).json({ success: false, message: 'Internal server error.' });
  });

  return app;
}

module.exports = createApp;
