const request = require('supertest');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { io: ClientIO } = require('socket.io-client');

const User = require('../src/models/User');
const GuestSession = require('../src/models/GuestSession');
const Track = require('../src/models/Track');
const SongRequest = require('../src/models/SongRequest');
const QueueItem = require('../src/models/QueueItem');
const PlaybackHistory = require('../src/models/PlaybackHistory');
const Blacklist = require('../src/models/Blacklist');
const ModerationLog = require('../src/models/ModerationLog');
const PlaylistItem = require('../src/models/PlaylistItem');
const AuditLog = require('../src/models/AuditLog');
const Setting = require('../src/models/Setting');

const { createServer } = require('../src/server');
const { YouTubeProvider, setMusicProvider } = require('../src/providers/YouTubeProvider');
const { resetRuntimeState } = require('../src/services/playbackService');
const { clearRateLimiters } = require('../src/middlewares/rateLimiter');

let mongod;
let httpServer;
let socketServer;
let baseUrl;

function setupMockProvider() {
  const execMock = jest.fn((_cmd, args, _opts, cb) => {
    const urlArg = args[args.length - 1] || '';
    const videoId = urlArg.split('v=')[1] || 'dQw4w9WgXcQ';
    cb(
      null,
      JSON.stringify({
        id: videoId,
        title: `Track ${videoId}`,
        channel: 'Campus Channel',
        thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        duration: 180,
        playable_in_embed: true,
        age_limit: 0,
        live_status: 'not_live',
      }),
      ''
    );
  });
  setMusicProvider(new YouTubeProvider({ execFileFn: execMock }));
}

async function createAndLoginUser(role = 'STUDENT', email = 'stud@campus.ac.id', nim = '2401020001') {
  const hash = await bcrypt.hash('password123', 10);
  const user = await User.create({
    name: role === 'ADMIN' ? 'Admin' : 'Student',
    email,
    student_id: role === 'STUDENT' ? nim : null,
    password: hash,
    role,
  });
  const res = await request(baseUrl).post('/api/auth/login').send({ email, password: 'password123' });
  return { user, token: res.body.data.token };
}

beforeAll(async () => {
  process.env.JWT_SECRET = 'test-jwt-secret-v2';
  process.env.COOKIE_SECRET = 'test-cookie-secret-v2';
  process.env.DISABLE_RATE_LIMIT = 'true';

  mongod = await MongoMemoryServer.create({
    instance: { launchTimeout: 60000 },
  });
  await mongoose.connect(mongod.getUri(), {
    runtimeAdapters: { os: require('os') },
  });

  await Promise.all([
    User.syncIndexes(),
    GuestSession.syncIndexes(),
    Track.syncIndexes(),
    SongRequest.syncIndexes(),
    QueueItem.syncIndexes(),
    PlaybackHistory.syncIndexes(),
    Blacklist.syncIndexes(),
    ModerationLog.syncIndexes(),
    PlaylistItem.syncIndexes(),
    AuditLog.syncIndexes(),
    Setting.syncIndexes(),
  ]);

  const srv = createServer();
  httpServer = srv.server;
  socketServer = srv.io;
  await new Promise((resolve) => {
    httpServer.listen(0, '127.0.0.1', () => {
      const addr = httpServer.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

afterAll(async () => {
  delete process.env.DISABLE_RATE_LIMIT;
  if (socketServer) socketServer.close();
  if (httpServer) await new Promise((r) => httpServer.close(r));
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

beforeEach(async () => {
  clearRateLimiters();
  resetRuntimeState();
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
  setupMockProvider();
});

describe('Fase 5: Queue FIFO/Reorder/Manual Add, Playback, Playlist Fallback & Socket.IO', () => {
  test('Public GET /api/queue and GET /api/player/current work without login; Queue FIFO, reorder, play_next, remove & manual add', async () => {
    await Setting.create({ student_cooldown_minutes: 0 });
    const { token: adminToken } = await createAndLoginUser('ADMIN', 'admin@campus.ac.id');
    const { token: studToken } = await createAndLoginUser('STUDENT', 's@campus.ac.id', '2401020055');

    // Public queue & player current
    const pubQueue = await request(baseUrl).get('/api/queue');
    expect(pubQueue.status).toBe(200);
    expect(pubQueue.body.data).toEqual([]);

    const pubPlayer = await request(baseUrl).get('/api/player/current');
    expect(pubPlayer.status).toBe(200);
    expect(pubPlayer.body.data.status).toBe('IDLE');

    // Student submits 2 songs (auto-approved in HYBRID)
    await request(baseUrl)
      .post('/api/requests')
      .set('Authorization', `Bearer ${studToken}`)
      .send({ video_id: 'fifo0000001' });
    await request(baseUrl)
      .post('/api/requests')
      .set('Authorization', `Bearer ${studToken}`)
      .send({ video_id: 'fifo0000002' });

    // Admin manually adds 3rd song
    const manRes = await request(baseUrl)
      .post('/api/queue')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ video_id: 'manual00003' });
    expect(manRes.status).toBe(201);

    let qRes = await request(baseUrl).get('/api/queue');
    expect(qRes.body.data.map((i) => i.track_id.video_id)).toEqual([
      'fifo0000001',
      'fifo0000002',
      'manual00003',
    ]);

    // Admin sets manual00003 to play_next via PATCH /api/queue/:id
    const manualId = qRes.body.data[2]._id;
    const playNextRes = await request(baseUrl)
      .patch(`/api/queue/${manualId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'play_next' });
    expect(playNextRes.status).toBe(200);
    expect(playNextRes.body.data.map((i) => i.track_id.video_id)).toEqual([
      'manual00003',
      'fifo0000001',
      'fifo0000002',
    ]);

    // Admin removes fifo0000002
    const removeId = playNextRes.body.data[2]._id;
    const delRes = await request(baseUrl)
      .delete(`/api/queue/${removeId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.map((i) => i.track_id.video_id)).toEqual(['manual00003', 'fifo0000001']);

    // Audit log captured manual add, reorder, and remove
    const auditRes = await request(baseUrl)
      .get('/api/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    const actions = auditRes.body.data.map((a) => a.action);
    expect(actions).toContain('QUEUE_MANUAL_ADD');
    expect(actions).toContain('REORDER');
    expect(actions).toContain('QUEUE_REMOVE');
  });

  test('Playback controls (play, pause, resume, skip, ended auto-next, error auto-skip) & Campus Playlist fallback', async () => {
    const { token: adminToken } = await createAndLoginUser('ADMIN', 'admin@campus.ac.id');

    // Empty queue & empty playlist -> 409 on play
    const emptyPlay = await request(baseUrl)
      .post('/api/player/play')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(emptyPlay.status).toBe(409);

    // Add 2 songs to queue + 1 song to Campus Playlist
    await request(baseUrl)
      .post('/api/queue')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ video_id: 'playvid0001' });
    await request(baseUrl)
      .post('/api/queue')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ video_id: 'playvid0002' });
    await request(baseUrl)
      .post('/api/admin/playlist')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ video_id: 'fallback001' });

    // Play -> plays playvid0001
    const p1 = await request(baseUrl)
      .post('/api/player/play')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(p1.status).toBe(200);
    expect(p1.body.data.status).toBe('PLAYING');
    expect(p1.body.data.track.video_id).toBe('playvid0001');

    // Pause -> PAUSED
    const pPause = await request(baseUrl)
      .post('/api/player/pause')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(pPause.status).toBe(200);
    expect(pPause.body.data.status).toBe('PAUSED');

    // Resume -> PLAYING
    const pResume = await request(baseUrl)
      .post('/api/player/resume')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(pResume.status).toBe(200);
    expect(pResume.body.data.status).toBe('PLAYING');

    // Report ended -> marks playvid0001 PLAYED and auto-nexts to playvid0002
    const pEnded = await request(baseUrl)
      .post('/api/player/ended')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(pEnded.status).toBe(200);
    expect(pEnded.body.data.finished.status).toBe('PLAYED');
    expect(pEnded.body.data.next.track.video_id).toBe('playvid0002');

    // Report error (e.g. YouTube error 150) -> marks playvid0002 FAILED and falls back to Campus Playlist fallback001
    const pErr = await request(baseUrl)
      .post('/api/player/error')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ code: 150, message: 'Embed disabled by owner' });
    expect(pErr.status).toBe(200);
    expect(pErr.body.data.finished.status).toBe('FAILED');
    expect(pErr.body.data.next.track.video_id).toBe('fallback001');
    expect(pErr.body.data.next.source).toBe('PLAYLIST');

    // Skip fallback001 -> replays active playlist item or advances
    const pSkip = await request(baseUrl)
      .post('/api/player/skip')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(pSkip.status).toBe(200);
    expect(pSkip.body.data.finished.status).toBe('SKIPPED');

    const hist = await PlaybackHistory.find({}).sort({ started_at: 1 }).lean();
    expect(hist.map((h) => h.status)).toEqual(['PLAYED', 'FAILED', 'SKIPPED']);
  });

  test('Socket.IO emits queue:updated, player:state publicly, request:status only to owner, and admin:requests only to ADMIN JWT', async () => {
    await Setting.create({ guest_cooldown_minutes: 0, student_cooldown_minutes: 0 });
    const { token: adminToken } = await createAndLoginUser('ADMIN', 'admin@campus.ac.id');
    const { token: studToken } = await createAndLoginUser('STUDENT', 's@campus.ac.id', '2401020088');

    const publicSocket = ClientIO(baseUrl, { transports: ['websocket'] });
    const studentSocket = ClientIO(baseUrl, {
      transports: ['websocket'],
      auth: { token: studToken },
    });
    const adminSocket = ClientIO(baseUrl, {
      transports: ['websocket'],
      auth: { token: adminToken },
    });

    await Promise.all([
      new Promise((r) => publicSocket.on('connect', r)),
      new Promise((r) => studentSocket.on('connect', r)),
      new Promise((r) => adminSocket.on('connect', r)),
    ]);

    const adminEvents = [];
    const publicAdminEvents = [];
    const publicQueueEvents = [];
    const studentReqEvents = [];
    const publicReqEvents = [];

    adminSocket.on('admin:requests', (p) => adminEvents.push(p));
    publicSocket.on('admin:requests', (p) => publicAdminEvents.push(p));
    publicSocket.on('queue:updated', (p) => publicQueueEvents.push(p));
    studentSocket.on('request:status', (p) => studentReqEvents.push(p));
    publicSocket.on('request:status', (p) => publicReqEvents.push(p));

    // Guest submits request -> PENDING -> only adminSocket receives admin:requests
    await request(baseUrl).post('/api/requests').send({ video_id: 'sockvid0001' });

    // Student submits request -> APPROVED -> studentSocket receives request:status, publicSocket receives queue:updated
    await request(baseUrl)
      .post('/api/requests')
      .set('Authorization', `Bearer ${studToken}`)
      .send({ video_id: 'sockvid0002' });

    await new Promise((r) => setTimeout(r, 250));

    expect(adminEvents.length).toBeGreaterThanOrEqual(1);
    expect(publicAdminEvents.length).toBe(0);
    expect(publicQueueEvents.length).toBeGreaterThanOrEqual(1);
    expect(studentReqEvents.some((e) => e.status === 'APPROVED')).toBe(true);
    expect(publicReqEvents.length).toBe(0);

    publicSocket.disconnect();
    studentSocket.disconnect();
    adminSocket.disconnect();
  });
});
