const express = require('express');
const cookieParser = require('cookie-parser');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const Track = require('../src/models/Track');
const musicRoutes = require('../src/routes/music.routes');
const { errorHandler } = require('../src/middleware/errorHandler');
const {
  YtdlpService,
  setYtdlpService,
  isValidVideoId,
} = require('../src/services/ytdlp.service');
const { clearRateLimiters } = require('../src/middleware/rateLimit');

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
  await Track.syncIndexes();

  app = express();
  app.use(express.json());
  app.use(cookieParser(process.env.COOKIE_SECRET));
  app.use('/api/music', musicRoutes);
  app.use(errorHandler);
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

beforeEach(async () => {
  clearRateLimiters();
  await Track.deleteMany({});
});

describe('Fase 3: ytdlp.service (YouTube search, metadata, clamping & thumbnail)', () => {
  test('Public search works without login, builds server thumbnail, clamps text (160/80), and caches results', async () => {
    const longTitle = 'A'.repeat(200);
    const longChannel = 'B'.repeat(120);
    const execMock = jest.fn((_cmd, _args, _opts, cb) => {
      cb(
        null,
        JSON.stringify({
          entries: [
            {
              id: 'dQw4w9WgXcQ',
              title: longTitle,
              channel: longChannel,
              thumbnail: 'https://malicious.example.com/spoofed.jpg',
              duration: 213,
            },
          ],
        }),
        ''
      );
    });

    const service = new YtdlpService({ execFileFn: execMock });
    setYtdlpService(service);

    const res1 = await request(app).get('/api/music/search?q=rick+astley');
    expect(res1.status).toBe(200);
    expect(res1.body.cached).toBe(false);
    expect(res1.body.data).toHaveLength(1);
    expect(res1.body.data[0].video_id).toBe('dQw4w9WgXcQ');
    expect(res1.body.data[0].title.length).toBeLessThanOrEqual(160);
    expect(res1.body.data[0].channel.length).toBeLessThanOrEqual(80);
    expect(res1.body.data[0].thumbnail).toBe('https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
    expect(res1.body.data[0].provider).toBe('youtube');

    expect(execMock).toHaveBeenCalledTimes(1);
    const [, args, opts] = execMock.mock.calls[0];
    expect(Array.isArray(args)).toBe(true);
    expect(args[0]).toBe('ytsearch10:rick astley');
    expect(args).toContain('--flat-playlist');
    expect(opts.shell).toBe(false);

    const res2 = await request(app).get('/api/music/search?q=Rick+Astley');
    expect(res2.status).toBe(200);
    expect(res2.body.cached).toBe(true);
    expect(execMock).toHaveBeenCalledTimes(1);
  });

  test('Shell injection characters in query never invoke shell and are passed as literal arg', async () => {
    const execMock = jest.fn((_cmd, _args, _opts, cb) => {
      cb(null, JSON.stringify({ entries: [] }), '');
    });
    setYtdlpService(new YtdlpService({ execFileFn: execMock }));

    const payload = 'lofi; rm -rf / | $(whoami)';
    const res = await request(app).get(`/api/music/search?q=${encodeURIComponent(payload)}`);
    expect(res.status).toBe(200);
    const [, args, opts] = execMock.mock.calls[0];
    expect(opts.shell).toBe(false);
    expect(args[0]).toBe(`ytsearch10:${payload}`);
  });

  test('Rejects invalid query lengths (400) and invalid video_id before invoking yt-dlp', async () => {
    const execMock = jest.fn();
    setYtdlpService(new YtdlpService({ execFileFn: execMock }));

    const tooShort = await request(app).get('/api/music/search?q=a');
    expect(tooShort.status).toBe(400);

    const tooLong = await request(app).get(`/api/music/search?q=${'x'.repeat(101)}`);
    expect(tooLong.status).toBe(400);

    const badId = await request(app).get('/api/music/not-valid-id!!');
    expect(badId.status).toBe(404);
    expect(isValidVideoId('dQw4w9WgXcQ')).toBe(true);
    expect(isValidVideoId(';rm -rf /')).toBe(false);
    expect(execMock).not.toHaveBeenCalled();
  });

  test('Handles yt-dlp timeout (504) and failure (502) safely without leaking stderr', async () => {
    const timeoutMock = jest.fn((_cmd, _args, _opts, cb) => {
      const err = new Error('Command killed');
      err.killed = true;
      err.signal = 'SIGTERM';
      cb(err, '', 'SECRET_INTERNAL_PATH /usr/local/bin/yt-dlp');
    });
    setYtdlpService(new YtdlpService({ execFileFn: timeoutMock }));

    const tRes = await request(app).get('/api/music/search?q=timeout+test');
    expect(tRes.status).toBe(504);
    expect(tRes.body.message).not.toContain('SECRET_INTERNAL_PATH');

    const failMock = jest.fn((_cmd, _args, _opts, cb) => {
      cb(new Error('Exit code 1'), '', 'SECRET_INTERNAL_STACKTRACE');
    });
    setYtdlpService(new YtdlpService({ execFileFn: failMock }));

    const fRes = await request(app).get('/api/music/search?q=error+test');
    expect(fRes.status).toBe(502);
    expect(fRes.body.message).not.toContain('SECRET_INTERNAL_STACKTRACE');
  });

  test('Enforces yt-dlp concurrency limit and fetches full metadata with --skip-download', async () => {
    let currentRunning = 0;
    let maxObserved = 0;

    const service = new YtdlpService({
      maxConcurrent: 2,
      execFileFn: (_cmd, args, _opts, cb) => {
        currentRunning++;
        maxObserved = Math.max(maxObserved, currentRunning);
        setTimeout(() => {
          currentRunning--;
          if (args.includes('--skip-download')) {
            cb(
              null,
              JSON.stringify({
                id: '5qap5aO4i9A',
                title: 'Lofi Hip Hop',
                channel: 'Lofi Girl',
                duration: 240,
                playable_in_embed: true,
                age_limit: 0,
                live_status: 'not_live',
              }),
              ''
            );
          } else {
            cb(null, JSON.stringify({ entries: [] }), '');
          }
        }, 30);
      },
    });
    setYtdlpService(service);

    await Promise.all([
      service.search('query one'),
      service.search('query two'),
      service.search('query three'),
      service.search('query four'),
    ]);
    expect(maxObserved).toBeLessThanOrEqual(2);

    const detailRes = await request(app).get('/api/music/5qap5aO4i9A');
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.video_id).toBe('5qap5aO4i9A');
    expect(detailRes.body.data.embeddable).toBe(true);
    expect(detailRes.body.data.thumbnail).toBe('https://i.ytimg.com/vi/5qap5aO4i9A/hqdefault.jpg');

    const saved = await Track.findOne({ video_id: '5qap5aO4i9A' });
    expect(saved).not.toBeNull();
  });
});
