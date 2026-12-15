const http = require('http');
const { loadEnv, env } = require('./config/env');

if (require.main === module) {
  loadEnv();
}

const { connectDB } = require('./config/database');
const createApp = require('./app');
const { initSocketServer } = require('./sockets');

function createServer() {
  const app = createApp();
  const server = http.createServer(app);
  const io = initSocketServer(server);
  app.set('io', io);
  return { app, server, io };
}

if (require.main === module) {
  connectDB();
  const { server } = createServer();
  server.listen(env.port, () => {
    console.log(`[Server] Running in ${env.nodeEnv} mode on port ${env.port}`);
  });
}

module.exports = { createServer };
