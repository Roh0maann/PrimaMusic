const express = require('express');
const cookieParser = require('cookie-parser');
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

const authRoutes = require('../src/routes/authRoutes');
const guestRoutes = require('../src/routes/guestRoutes');
const requestRoutes = require('../src/routes/requestRoutes');
const quotaRoutes = require('../src/routes/quotaRoutes');
const adminRoutes = require('../src/routes/adminRoutes');
const { YouTubeProvider, setMusicProvider } = require('../src/providers/YouTubeProvider');
const { clearRateLimiters } = require('../src/middlewares/rateLimiter');

let mongod;
let app;

function makeMockProvider(overrides = {}) {
  const execMock = jest.fn((_cmd, args, _opts, cb) => {
    const urlArg = args[args.length - 1] || '';
    const videoId = urlArg.split('v=')[1] || 'dQw4w9WgXcQ';
    const custom = overrides[videoId] || {};
    cb(
      null,
      JSON.stringify({
        id: videoId,
        title: custom.title || `Song ${videoId}`,
        channel: custom.channel || 'Campus Channel',
        thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        duration: custom.duration !== undefined ? custom.duration : 180,
        playable_in_embed: custom.playable_in_embed !== undefined ? custom.playable_in_embed : true,
        age_limit: custom.age_limit !== undefined ? custom.age_limit : 0,
        live_status: custom.live_status || 'not_live',
        availability: custom.availability || 'public',
      }),
      ''
    );
  });
  const provider = new YouTubeProvider({ execFileFn: execMock });
  setMusicProvider(provider);
  return { provider, execMock };
}

async function createAndLoginUser(role = 'STUDENT', email = 'student@campus.ac.id', nim = '2401020001') {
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

  app = express();
  app.use(express.json());
  app.use(cookieParser(process.env.COOKIE_SECRET));
  app.use('/api/auth', authRoutes);
  app.use('/api/guest', guestRoutes);
  app.use('/api/requests', requestRoutes);
  app.use('/api/quota', quotaRoutes);
  app.use('/api/admin', adminRoutes);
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

describe('Fase 4: Request Validation, Quotas, Hybrid Moderation & Admin CRUD', () => {
  test('Guest quota allows 2 requests, rejects 3rd with login message, excludes CANCELLED, and resets next WITA day', async () => {
    makeMockProvider();
    await Setting.create({ guest_request_limit: 2, guest_cooldown_minutes: 0 });
    const agent = request.agent(app);

    const r1 = await agent.post('/api/requests').send({ video_id: 'vid00000001' });
    expect(r1.status).toBe(201);
    expect(r1.body.data.status).toBe('PENDING'); // HYBRID Guest -> PENDING

    const r2 = await agent.post('/api/requests').send({ video_id: 'vid00000002' });
    expect(r2.status).toBe(201);

    const qRes = await agent.get('/api/quota');
    expect(qRes.status).toBe(200);
    expect(qRes.body.data.used).toBe(2);
    expect(qRes.body.data.remaining).toBe(0);

    // 3rd request rejected with login prompt
    const r3 = await agent.post('/api/requests').send({ video_id: 'vid00000003' });
    expect(r3.status).toBe(429);
    expect(r3.body.code).toBe('GUEST_QUOTA_EXCEEDED');
    expect(r3.body.message).toMatch(/login/i);

    // Cancelling 1 request frees up quota slot (CANCELLED not counted)
    const delRes = await agent.delete(`/api/requests/${r2.body.data._id}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.status).toBe('CANCELLED');

    const r3AfterCancel = await agent.post('/api/requests').send({ video_id: 'vid00000003' });
    expect(r3AfterCancel.status).toBe(201);

    // Simulate yesterday WITA requests -> today's quota resets to 0
    await SongRequest.collection.updateMany(
      {},
      { $set: { created_at: new Date(Date.now() - 48 * 3600 * 1000) } }
    );
    await GuestSession.updateMany({}, { quota_date: '2020-01-01', request_count: 2 });

    const rNextDay = await agent.post('/api/requests').send({ video_id: 'vid00000004' });
    expect(rNextDay.status).toBe(201);
  });

  test('Student in HYBRID mode can request > 2 songs up to student limit and auto-approves into queue', async () => {
    makeMockProvider();
    await Setting.create({ student_request_limit: 4, student_cooldown_minutes: 0, moderation_mode: 'HYBRID' });
    const { token } = await createAndLoginUser('STUDENT');

    for (let i = 1; i <= 4; i++) {
      const res = await request(app)
        .post('/api/requests')
        .set('Authorization', `Bearer ${token}`)
        .send({ video_id: `studvid000${i}` });
      expect(res.status).toBe(201);
      expect(res.body.data.status).toBe('APPROVED');
    }

    const queueCount = await QueueItem.countDocuments({ status: 'WAITING' });
    expect(queueCount).toBe(4);

    const fifth = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${token}`)
      .send({ video_id: 'studvid0005' });
    expect(fifth.status).toBe(429);
    expect(fifth.body.code).toBe('STUDENT_QUOTA_EXCEEDED');
  });

  test('Cheap DB checks run BEFORE yt-dlp (closed status, cooldown) and metadata checks enforce rules', async () => {
    const { execMock } = makeMockProvider({
      nonembed001: { playable_in_embed: false },
      livevid0001: { live_status: 'is_live' },
      longvid0001: { duration: 600 },
      age18vid001: { age_limit: 18 },
      badkwvid001: { title: 'Explicit Toxic Song' },
    });

    const { user: admin, token: adminToken } = await createAndLoginUser('ADMIN', 'admin@campus.ac.id');
    const { token: studToken } = await createAndLoginUser('STUDENT', 's@campus.ac.id', '2401020099');

    // 1. CLOSED rejects before calling yt-dlp
    await Setting.create({ request_status: 'CLOSED', student_cooldown_minutes: 2 });
    const closedRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${studToken}`)
      .send({ video_id: 'okvid000001' });
    expect(closedRes.status).toBe(403);
    expect(closedRes.body.code).toBe('REQUEST_CLOSED');
    expect(execMock).not.toHaveBeenCalled();

    // Open requests
    await Setting.updateOne({}, { request_status: 'OPEN', age_restricted_policy: 'MANUAL_REVIEW' });

    // Non-embeddable -> 400
    const nonEmbed = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${studToken}`)
      .send({ video_id: 'nonembed001' });
    expect(nonEmbed.status).toBe(400);
    expect(nonEmbed.body.code).toBe('NOT_EMBEDDABLE');

    // Live -> 400
    const live = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${studToken}`)
      .send({ video_id: 'livevid0001' });
    expect(live.status).toBe(400);
    expect(live.body.code).toBe('LIVE_VIDEO_NOT_ALLOWED');

    // Duration > 420s -> 400
    const tooLong = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${studToken}`)
      .send({ video_id: 'longvid0001' });
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.code).toBe('DURATION_EXCEEDED');

    // Blacklist KEYWORD -> 403
    await Blacklist.create({
      type: 'KEYWORD',
      name: 'toxic',
      reason: 'Inappropriate keyword',
      created_by: admin._id,
    });
    const kwRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${studToken}`)
      .send({ video_id: 'badkwvid001' });
    expect(kwRes.status).toBe(403);
    expect(kwRes.body.code).toBe('BLACKLISTED_KEYWORD');

    // age_limit >= 18 with MANUAL_REVIEW -> NEEDS_REVIEW
    const ageRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${studToken}`)
      .send({ video_id: 'age18vid001' });
    expect(ageRes.status).toBe(201);
    expect(ageRes.body.data.status).toBe('NEEDS_REVIEW');

    // Cooldown active rejects before calling yt-dlp
    const callsBeforeCooldown = execMock.mock.calls.length;
    const cdRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${studToken}`)
      .send({ video_id: 'okvid000001' });
    expect(cdRes.status).toBe(429);
    expect(cdRes.body.code).toBe('COOLDOWN_ACTIVE');
    expect(execMock.mock.calls.length).toBe(callsBeforeCooldown);

    // Disable cooldown to test duplicate and recently played
    await request(app)
      .patch('/api/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ student_cooldown_minutes: 0 });

    // Duplicate -> 409
    const dupRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${studToken}`)
      .send({ video_id: 'age18vid001' });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.code).toBe('DUPLICATE_REQUEST');

    // Recently played -> 409
    const playedTrack = await Track.create({
      video_id: 'recent00001',
      title: 'Recent Song',
      channel: 'Chan',
      duration: 150,
    });
    await PlaybackHistory.create({
      track_id: playedTrack._id,
      status: 'PLAYED',
      started_at: new Date(),
      finished_at: new Date(),
    });
    const recentRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${studToken}`)
      .send({ video_id: 'recent00001' });
    expect(recentRes.status).toBe(409);
    expect(recentRes.body.code).toBe('RECENTLY_PLAYED');
  });

  test('Admin moderation (approve/reject), blacklist, playlist, settings, history & audit logs', async () => {
    makeMockProvider();
    await Setting.create({ guest_cooldown_minutes: 0 });
    const { token: adminToken } = await createAndLoginUser('ADMIN', 'admin@campus.ac.id');
    const agent = request.agent(app);

    const g1 = await agent.post('/api/requests').send({ video_id: 'modvid00001' });
    const g2 = await agent.post('/api/requests').send({ video_id: 'modvid00002' });

    const listRes = await request(app)
      .get('/api/admin/requests')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(2);

    const appRes = await request(app)
      .post(`/api/admin/requests/${g1.body.data._id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Good song' });
    expect(appRes.status).toBe(200);
    expect(appRes.body.data.status).toBe('APPROVED');
    expect(await QueueItem.countDocuments({ status: 'WAITING' })).toBe(1);

    const rejRes = await request(app)
      .post(`/api/admin/requests/${g2.body.data._id}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Off-topic' });
    expect(rejRes.status).toBe(200);
    expect(rejRes.body.data.status).toBe('REJECTED');
    expect(rejRes.body.data.moderation_reason).toBe('Off-topic');

    // Playlist add & list
    const plAdd = await request(app)
      .post('/api/admin/playlist')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ video_id: 'plvid000001' });
    expect(plAdd.status).toBe(201);

    // Moderation & Audit logs recorded
    const modHist = await request(app)
      .get('/api/admin/history/moderation')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(modHist.status).toBe(200);
    expect(modHist.body.data).toHaveLength(2);

    const auditRes = await request(app)
      .get('/api/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(auditRes.status).toBe(200);
    const actions = auditRes.body.data.map((a) => a.action);
    expect(actions).toContain('APPROVE');
    expect(actions).toContain('REJECT');
    expect(actions).toContain('PLAYLIST_ADD');
  });
});
