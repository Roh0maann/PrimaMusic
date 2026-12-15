const express = require('express');
const cookieParser = require('cookie-parser');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const Track = require('../src/models/Track');
const musicRoutes = require('../src/routes/musicRoutes');
const { YouTubeProvider, setMusicProvider, isValidVideoId } = require('../src/providers/YouTubeProvider');
const { clearRateLimiters } = require('../src/middlewares/rateLimiter');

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
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

beforeEach(async () => {
  clearRateLimiters();
  await Track.deleteMany({});
});

describe('Fase 3: Music Provider Abstraction & YouTubeProvider (yt-dlp)', () => {
  test('Public search works without login, uses shell:false with array args, and caches results', async () => {
    const execMock = jest.fn((_cmd, _args, _opts, cb) => {
      cb(
        null,
        JSON.stringify({
          entries: [
            {
              id: 'dQw4w9WgXcQ',
              title: 'Never Gonna Give You Up',
              channel: 'Rick Astley',
              thumbnail: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
              duration: 213,
            },
          ],
        }),
        ''
      );
    });

    const provider = new YouTubeProvider({ execFileFn: execMock });
    setMusicProvider(provider);

    const res1 = await request(app).get('/api/music/search?q=rick+astley');
    expect(res1.status).toBe(200);
    expect(res1.body.cached).toBe(false);
    expect(res1.body.data).toHaveLength(1);
    expect(res1.body.data[0]).toEqual({
      video_id: 'dQw4w9WgXcQ',
      title: 'Never Gonna Give You Up',
      channel: 'Rick Astley',
      thumbnail: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
      duration: 213,
      provider: 'youtube',
    });

    // Verify shell: false and argument array
    expect(execMock).toHaveBeenCalledTimes(1);
    const [, args, opts] = execMock.mock.calls[0];
    expect(Array.isArray(args)).toBe(true);
    expect(args[0]).toBe('ytsearch10:rick astley');
    expect(args).toContain('--flat-playlist');
    expect(opts.shell).toBe(false);

    // Second identical search hits TTL cache
    const res2 = await request(app).get('/api/music/search?q=Rick+Astley');
    expect(res2.status).toBe(200);
    expect(res2.body.cached).toBe(true);
    expect(execMock).toHaveBeenCalledTimes(1);
  });

  test('Shell injection characters in query never invoke shell and are passed as literal arg', async () => {
    const execMock = jest.fn((_cmd, _args, _opts, cb) => {
      cb(null, JSON.stringify({ entries: [] }), '');
    });
    setMusicProvider(new YouTubeProvider({ execFileFn: execMock }));

    const payload = 'lofi; rm -rf / | $(whoami)';
    const res = await request(app).get(`/api/music/search?q=${encodeURIComponent(payload)}`);
    expect(res.status).toBe(200);
    const [, args, opts] = execMock.mock.calls[0];
    expect(opts.shell).toBe(false);
    expect(args[0]).toBe(`ytsearch10:${payload}`);
  });

  test('Rejects invalid query lengths (400) and invalid video_id before invoking yt-dlp', async () => {
    const execMock = jest.fn();
    setMusicProvider(new YouTubeProvider({ execFileFn: execMock }));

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
    setMusicProvider(new YouTubeProvider({ execFileFn: timeoutMock }));

    const tRes = await request(app).get('/api/music/search?q=timeout+test');
    expect(tRes.status).toBe(504);
    expect(tRes.body.message).not.toContain('SECRET_INTERNAL_PATH');

    const failMock = jest.fn((_cmd, _args, _opts, cb) => {
      cb(new Error('Exit code 1'), '', 'SECRET_INTERNAL_STACKTRACE');
    });
    setMusicProvider(new YouTubeProvider({ execFileFn: failMock }));

    const fRes = await request(app).get('/api/music/search?q=error+test');
    expect(fRes.status).toBe(502);
    expect(fRes.body.message).not.toContain('SECRET_INTERNAL_STACKTRACE');
  });

  test('Enforces yt-dlp concurrency limit and fetches full metadata for valid videoId', async () => {
    let currentRunning = 0;
    let maxObserved = 0;

    const provider = new YouTubeProvider({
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
                thumbnail: 'https://i.ytimg.com/vi/5qap5aO4i9A/hqdefault.jpg',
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
    setMusicProvider(provider);

    await Promise.all([
      provider.search('query one'),
      provider.search('query two'),
      provider.search('query three'),
      provider.search('query four'),
    ]);
    expect(maxObserved).toBeLessThanOrEqual(2);

    const detailRes = await request(app).get('/api/music/5qap5aO4i9A');
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.video_id).toBe('5qap5aO4i9A');
    expect(detailRes.body.data.embeddable).toBe(true);

    const saved = await Track.findOne({ video_id: '5qap5aO4i9A' });
    expect(saved).not.toBeNull();
  });
});
