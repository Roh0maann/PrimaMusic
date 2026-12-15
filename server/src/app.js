const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const { env } = require('./config/env');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

function createApp(io = null) {
  const app = express();

  app.set('io', io);
  app.set('trust proxy', 1);

  const clientOrigin = env.clientUrl;
  app.use(
    cors({
      origin: clientOrigin === '*' ? true : clientOrigin.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser(env.cookieSecret));

  app.use((req, _res, next) => {
    req.io = app.get('io');
    next();
  });

  app.use('/api/auth', require('./routes/auth.routes'));
  app.use('/api/guest', require('./routes/guest.routes'));
  app.use('/api/quota', require('./routes/quota.routes'));
  app.use('/api/music', require('./routes/music.routes'));
  app.use('/api/requests', require('./routes/request.routes'));
  app.use('/api/queue', require('./routes/queue.routes'));
  app.use('/api/player', require('./routes/player.routes'));
  app.use('/api/admin', require('./routes/admin.routes'));

  app.get('/api/health', (_req, res) =>
    res.json({ status: 'ok', uptime: process.uptime(), version: '2.0.0' })
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
