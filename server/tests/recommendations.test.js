const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const Track = require('../src/models/Track');
const PlaybackHistory = require('../src/models/PlaybackHistory');
const Blacklist = require('../src/models/Blacklist');
const createApp = require('../src/app');

let mongod;
let app;

beforeAll(async () => {
  process.env.JWT_SECRET = 'test-jwt-secret-v2';
  process.env.COOKIE_SECRET = 'test-cookie-secret-v2';
  mongod = await MongoMemoryServer.create({
    instance: { launchTimeout: 60000 },
  });
  await mongoose.connect(mongod.getUri(), {
    runtimeAdapters: { os: require('os') },
  });
  app = createApp();
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

beforeEach(async () => {
  await Promise.all([
    Track.deleteMany({}),
    PlaybackHistory.deleteMany({}),
    Blacklist.deleteMany({}),
  ]);
});

describe('GET /api/music/recommendations', () => {
  test('aggregates PLAYED tracks by frequency, ignores SKIPPED/FAILED & blacklisted tracks, and respects limit', async () => {
    const [trackA, trackB, trackC, trackBlocked] = await Track.create([
      {
        video_id: 'recvid00001',
        title: 'Most Played Song',
        channel: 'Artist A',
        thumbnail: 'https://i.ytimg.com/vi/recvid00001/hqdefault.jpg',
        duration: 210,
        embeddable: true,
      },
      {
        video_id: 'recvid00002',
        title: 'Second Popular Song',
        channel: 'Artist B',
        thumbnail: 'https://i.ytimg.com/vi/recvid00002/hqdefault.jpg',
        duration: 185,
        embeddable: true,
      },
      {
        video_id: 'recvid00003',
        title: 'Skipped Only Song',
        channel: 'Artist C',
        thumbnail: 'https://i.ytimg.com/vi/recvid00003/hqdefault.jpg',
        duration: 190,
        embeddable: true,
      },
      {
        video_id: 'recvid00004',
        title: 'Blacklisted Popular Song',
        channel: 'Blocked Channel',
        thumbnail: 'https://i.ytimg.com/vi/recvid00004/hqdefault.jpg',
        duration: 200,
        embeddable: true,
      },
    ]);

    const now = Date.now();
    await PlaybackHistory.create([
      // trackA: 3 PLAYED
      { track_id: trackA._id, status: 'PLAYED', started_at: new Date(now - 3000) },
      { track_id: trackA._id, status: 'PLAYED', started_at: new Date(now - 2000) },
      { track_id: trackA._id, status: 'PLAYED', started_at: new Date(now - 1000) },
      // trackB: 2 PLAYED + 2 SKIPPED (only 2 should count)
      { track_id: trackB._id, status: 'PLAYED', started_at: new Date(now - 5000) },
      { track_id: trackB._id, status: 'PLAYED', started_at: new Date(now - 4000) },
      { track_id: trackB._id, status: 'SKIPPED', started_at: new Date(now - 3500) },
      { track_id: trackB._id, status: 'FAILED', started_at: new Date(now - 3200) },
      // trackC: only SKIPPED (should not appear)
      { track_id: trackC._id, status: 'SKIPPED', started_at: new Date(now - 1500) },
      // trackBlocked: 5 PLAYED but blacklisted (should not appear)
      { track_id: trackBlocked._id, status: 'PLAYED', started_at: new Date(now - 500) },
      { track_id: trackBlocked._id, status: 'PLAYED', started_at: new Date(now - 400) },
      { track_id: trackBlocked._id, status: 'PLAYED', started_at: new Date(now - 300) },
      { track_id: trackBlocked._id, status: 'PLAYED', started_at: new Date(now - 200) },
      { track_id: trackBlocked._id, status: 'PLAYED', started_at: new Date(now - 100) },
    ]);

    await Blacklist.create({
      type: 'VIDEO',
      reference_id: 'recvid00004',
      name: 'Blacklisted Popular Song',
      reason: 'Blocked for test',
      created_by: new mongoose.Types.ObjectId(),
    });

    const res = await request(app).get('/api/music/recommendations?limit=5');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveLength(2);

    expect(res.body.data[0].video_id).toBe('recvid00001');
    expect(res.body.data[0].play_count).toBe(3);
    expect(res.body.data[1].video_id).toBe('recvid00002');
    expect(res.body.data[1].play_count).toBe(2);

    const limitedRes = await request(app).get('/api/music/recommendations?limit=1');
    expect(limitedRes.status).toBe(200);
    expect(limitedRes.body.data).toHaveLength(1);
    expect(limitedRes.body.data[0].video_id).toBe('recvid00001');
  });
});
