const request = require('supertest');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const { MongoMemoryServer } = require('mongodb-memory-server');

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

const createApp = require('../src/app');
const { YouTubeProvider, setMusicProvider } = require('../src/providers/YouTubeProvider');
const { getWitaScheduleInfo } = require('../src/utils/witaTime');
const { clearRateLimiters } = require('../src/middlewares/rateLimiter');

let mongod;
let app;

function setupMockProvider(overrides = {}) {
  const execMock = jest.fn((_cmd, args, _opts, cb) => {
    const urlArg = args[args.length - 1] || '';
    const videoId = urlArg.split('v=')[1] || 'dQw4w9WgXcQ';
    const c = overrides[videoId] || {};
    cb(
      null,
      JSON.stringify({
        id: videoId,
        title: c.title || `Song ${videoId}`,
        channel: c.channel || 'Normal Channel',
        thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        duration: c.duration ?? 200,
        playable_in_embed: c.playable_in_embed ?? true,
        age_limit: c.age_limit ?? 0,
        live_status: c.live_status || 'not_live',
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
  const res = await request(app).post('/api/auth/login').send({ email, password: 'password123' });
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

  app = createApp();
});

afterAll(async () => {
  delete process.env.DISABLE_RATE_LIMIT;
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

beforeEach(async () => {
  clearRateLimiters();
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

describe('Fase 6 (E2E & Security): Schedule, Blacklists, Ownership, Isolation & RBAC', () => {
  test('SCHEDULED request_status allows inside WITA window and rejects outside window', async () => {
    setupMockProvider();
    const { token } = await createAndLoginUser('STUDENT');
    const nowWita = getWitaScheduleInfo();

    // Empty schedule -> outside window -> 403
    await Setting.create({ request_status: 'SCHEDULED', schedule: [] });
    const outRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${token}`)
      .send({ video_id: 'sched000001' });
    expect(outRes.status).toBe(403);
    expect(outRes.body.code).toBe('REQUEST_CLOSED');

    // Full-day slot for today's WITA day -> allowed -> 201
    await Setting.updateOne(
      {},
      { schedule: [{ day: nowWita.dayCode, start_time: '00:00', end_time: '23:59' }] }
    );
    const inRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${token}`)
      .send({ video_id: 'sched000001' });
    expect(inRes.status).toBe(201);
  });

  test('VIDEO blacklist, CHANNEL blacklist, and age_limit AUTO_REJECT block requests (403)', async () => {
    setupMockProvider({
      blvid000001: { title: 'Blocked Video' },
      blchan00001: { channel: 'Banned Channel' },
      age18vid002: { age_limit: 18 },
    });
    const { user: admin } = await createAndLoginUser('ADMIN', 'admin@campus.ac.id');
    const { token: studToken } = await createAndLoginUser('STUDENT');

    await Setting.create({
      student_cooldown_minutes: 0,
      age_restricted_policy: 'AUTO_REJECT',
    });

    await Blacklist.insertMany([
      { type: 'VIDEO', reference_id: 'blvid000001', name: 'Blocked Video', reason: 'Spam', created_by: admin._id },
      { type: 'CHANNEL', reference_id: 'Banned Channel', name: 'Banned Channel', reason: 'NSFW', created_by: admin._id },
    ]);

    const r1 = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${studToken}`)
      .send({ video_id: 'blvid000001' });
    expect(r1.status).toBe(403);
    expect(r1.body.code).toBe('BLACKLISTED_VIDEO');

    const r2 = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${studToken}`)
      .send({ video_id: 'blchan00001' });
    expect(r2.status).toBe(403);
    expect(r2.body.code).toBe('BLACKLISTED_CHANNEL');

    const r3 = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${studToken}`)
      .send({ video_id: 'age18vid002' });
    expect(r3.status).toBe(403);
    expect(r3.body.code).toBe('AGE_RESTRICTED');
  });

  test('Guest requests do NOT migrate to student account on login; ownership & RBAC enforced on /api/requests/:id and Admin APIs', async () => {
    setupMockProvider();
    await Setting.create({ guest_cooldown_minutes: 0, student_cooldown_minutes: 0 });
    const { token: stud1Token } = await createAndLoginUser('STUDENT', 's1@campus.ac.id', '2401020001');
    const { token: stud2Token } = await createAndLoginUser('STUDENT', 's2@campus.ac.id', '2401020002');
    const { token: adminToken } = await createAndLoginUser('ADMIN', 'admin@campus.ac.id');

    const guestAgent = request.agent(app);
    const gReq = await guestAgent.post('/api/requests').send({ video_id: 'guestvid001' });
    expect(gReq.status).toBe(201);

    // Student 1 logging in has 0 requests of their own (guest request not migrated)
    const s1My = await request(app)
      .get('/api/requests/my')
      .set('Authorization', `Bearer ${stud1Token}`);
    expect(s1My.status).toBe(200);
    expect(s1My.body.data).toHaveLength(0);

    // Student 1 creates own request
    const s1Req = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${stud1Token}`)
      .send({ video_id: 'stud1vid001' });
    expect(s1Req.status).toBe(201);

    // Student 2 cannot inspect or cancel Student 1's request (403)
    const s2View = await request(app)
      .get(`/api/requests/${s1Req.body.data._id}`)
      .set('Authorization', `Bearer ${stud2Token}`);
    expect(s2View.status).toBe(403);

    const s2Del = await request(app)
      .delete(`/api/requests/${s1Req.body.data._id}`)
      .set('Authorization', `Bearer ${stud2Token}`);
    expect(s2Del.status).toBe(403);

    // Admin CAN view any request detail (200)
    const admView = await request(app)
      .get(`/api/requests/${s1Req.body.data._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(admView.status).toBe(200);

    // Student cannot access Admin endpoints (403)
    const admCheck = await request(app)
      .get('/api/admin/audit-logs')
      .set('Authorization', `Bearer ${stud1Token}`);
    expect(admCheck.status).toBe(403);
  });

  // Optional real yt-dlp integration test (enabled when RUN_YTDLP_INTEGRATION=true)
  const maybeIt = process.env.RUN_YTDLP_INTEGRATION === 'true' ? test : test.skip;
  maybeIt('Real yt-dlp integration search works when binary is installed', async () => {
    const provider = new YouTubeProvider();
    setMusicProvider(provider);
    const res = await request(app).get('/api/music/search?q=lofi+beats');
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
  });
});
