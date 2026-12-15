const mongoose = require('mongoose');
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
const { getWitaDateString, getStartOfWitaDay, getWitaScheduleInfo } = require('../src/utils/witaTime');
const { logAudit } = require('../src/utils/auditLogger');
const { migrateV2 } = require('../scripts/migrate-v2');

let mongod;

beforeAll(async () => {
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
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

beforeEach(async () => {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

describe('Fase 1: Database Schema v2.0, WITA Time & Migration', () => {
  test('User model only allows STUDENT and ADMIN roles and enforces unique student_id for STUDENT', async () => {
    const student = await User.create({
      name: 'Mhs 1',
      email: 'mhs1@campus.ac.id',
      student_id: '2401020100',
      password: 'hashedpassword',
      role: 'STUDENT',
    });
    expect(student.role).toBe('STUDENT');

    // Legacy roles rejected
    await expect(
      User.create({
        name: 'Op',
        email: 'op@campus.ac.id',
        password: 'hashedpassword',
        role: 'OPERATOR',
      })
    ).rejects.toThrow();

    await expect(
      User.create({
        name: 'SA',
        email: 'sa@campus.ac.id',
        password: 'hashedpassword',
        role: 'SUPER_ADMIN',
      })
    ).rejects.toThrow();

    // Multiple ADMIN accounts without student_id allowed
    const admin1 = await User.create({
      name: 'Admin 1',
      email: 'admin1@campus.ac.id',
      password: 'hashedpassword',
      role: 'ADMIN',
    });
    const admin2 = await User.create({
      name: 'Admin 2',
      email: 'admin2@campus.ac.id',
      password: 'hashedpassword',
      role: 'ADMIN',
    });
    expect(admin1.role).toBe('ADMIN');
    expect(admin2.role).toBe('ADMIN');

    // Duplicate student_id for STUDENT rejected
    await expect(
      User.create({
        name: 'Mhs Dup',
        email: 'mhs2@campus.ac.id',
        student_id: '2401020100',
        password: 'hashedpassword',
        role: 'STUDENT',
      })
    ).rejects.toThrow();
  });

  test('Track model validates 11-char video_id, uses YouTube fields, and omits album/explicit', async () => {
    const track = await Track.create({
      video_id: 'dQw4w9WgXcQ',
      title: 'Test Song',
      channel: 'Test Channel',
      thumbnail: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
      duration: 212,
      embeddable: true,
      age_limit: 0,
    });
    expect(track.provider).toBe('youtube');
    expect(track.album).toBeUndefined();
    expect(track.explicit).toBeUndefined();

    // Invalid video_id rejected
    await expect(
      Track.create({
        video_id: 'invalid-id',
        title: 'Bad',
        channel: 'Bad',
        duration: 100,
      })
    ).rejects.toThrow();

    // Duplicate video_id rejected
    await expect(
      Track.create({
        video_id: 'dQw4w9WgXcQ',
        title: 'Dup',
        channel: 'Chan',
        duration: 100,
      })
    ).rejects.toThrow();
  });

  test('GuestSession has unique guest_id and TTL index on expires_at', async () => {
    const expires = new Date(Date.now() + 86400000);
    const gs = await GuestSession.create({
      guest_id: '550e8400-e29b-41d4-a716-446655440000',
      ip_hash: 'abc123hash',
      quota_date: '2026-12-02',
      request_count: 1,
      expires_at: expires,
    });
    expect(gs.request_count).toBe(1);

    const indexes = await GuestSession.collection.indexes();
    const ttlIdx = indexes.find((i) => i.key && i.key.expires_at === 1);
    expect(ttlIdx).toBeDefined();
    expect(ttlIdx.expireAfterSeconds).toBe(0);
  });

  test('SongRequest, QueueItem, PlaybackHistory, Blacklist, PlaylistItem, AuditLog, and Setting schemas match SRS v2.0', async () => {
    const admin = await User.create({
      name: 'Admin',
      email: 'adm@campus.ac.id',
      password: 'hash',
      role: 'ADMIN',
    });
    const track = await Track.create({
      video_id: 'abcdefghijk',
      title: 'Campus Vibe',
      channel: 'Primakara Radio',
      duration: 180,
    });

    // Guest SongRequest (user_id null, guest_id set)
    const reqGuest = await SongRequest.create({
      user_id: null,
      guest_id: 'guest-uuid-1',
      track_id: track._id,
    });
    expect(reqGuest.user_id).toBeNull();
    expect(reqGuest.status).toBe('PENDING');

    // QueueItem uses WAITING default and FAILED enum
    const qi = await QueueItem.create({
      request_id: reqGuest._id,
      track_id: track._id,
      position: 1,
    });
    expect(qi.status).toBe('WAITING');

    // PlaybackHistory supports requested_by_guest and FAILED
    const ph = await PlaybackHistory.create({
      track_id: track._id,
      requested_by_user: null,
      requested_by_guest: 'guest-uuid-1',
      status: 'FAILED',
      finished_at: new Date(),
    });
    expect(ph.status).toBe('FAILED');

    // Blacklist uses VIDEO | CHANNEL | KEYWORD
    const bl = await Blacklist.create({
      type: 'VIDEO',
      reference_id: 'abcdefghijk',
      name: 'Campus Vibe',
      reason: 'Policy',
      created_by: admin._id,
    });
    expect(bl.type).toBe('VIDEO');

    // PlaylistItem & AuditLog
    const pli = await PlaylistItem.create({
      track_id: track._id,
      added_by: admin._id,
    });
    expect(pli.active).toBe(true);

    const audit = await logAudit({
      actor_id: admin._id,
      actor_type: 'ADMIN',
      action: 'LOGIN',
      target: admin._id.toString(),
      detail: { ip: '127.0.0.1' },
    });
    expect(audit.action).toBe('LOGIN');

    // Setting defaults
    const setting = await Setting.create({});
    expect(setting.guest_request_limit).toBe(2);
    expect(setting.student_request_limit).toBe(10);
    expect(setting.guest_cooldown_minutes).toBe(10);
    expect(setting.student_cooldown_minutes).toBe(2);
    expect(setting.recently_played_minutes).toBe(120);
    expect(setting.max_track_duration_seconds).toBe(420);
    expect(setting.moderation_mode).toBe('HYBRID');
    expect(setting.age_restricted_policy).toBe('MANUAL_REVIEW');
    expect(setting.request_status).toBe('OPEN');
  });

  test('WITA helpers calculate UTC+8 date and midnight reset boundaries accurately', () => {
    // 2026-12-02 16:30:00 UTC == 2026-12-03 00:30:00 WITA
    const utcDate = new Date('2026-12-02T16:30:00.000Z');
    expect(getWitaDateString(utcDate)).toBe('2026-12-03');
    const startOfDay = getStartOfWitaDay(utcDate);
    expect(startOfDay.toISOString()).toBe('2026-12-02T16:00:00.000Z');
    const sched = getWitaScheduleInfo(utcDate);
    expect(sched.time).toBe('00:30');
    expect(sched.dayCode).toBe('THU');
  });

  test('migrateV2 upgrades legacy v1 documents cleanly', async () => {
    const db = mongoose.connection.db;

    // Simulate legacy v1 tracks collection without v2 video_id_1 index
    await db.collection('tracks').dropIndex('video_id_1').catch(() => {});

    await db.collection('users').insertMany([
      { name: 'Op', email: 'op@campus.ac.id', password: 'h', role: 'OPERATOR', status: 'ACTIVE' },
      { name: 'SA', email: 'sa@campus.ac.id', password: 'h', role: 'SUPER_ADMIN', status: 'ACTIVE' },
    ]);

    const ytTrackId = new mongoose.Types.ObjectId();
    const itunesTrackId = new mongoose.Types.ObjectId();
    await db.collection('tracks').insertMany([
      {
        _id: ytTrackId,
        provider_track_id: 'dQw4w9WgXcQ',
        title: 'YT Song',
        artist: 'Rick',
        album: 'Legacy Album',
        cover: 'https://img.example.com/1.jpg',
        preview_url: 'https://preview.example.com/1.mp3',
        duration: 212000,
        explicit: true,
        provider: 'YouTube',
      },
      {
        _id: itunesTrackId,
        provider_track_id: '1440857781',
        title: 'iTunes Song',
        artist: 'Old Artist',
        duration: 30000,
        provider: 'iTunes',
      },
    ]);

    await db.collection('blacklists').insertOne({
      type: 'ARTIST',
      reference_id: 'Some Artist',
      name: 'Some Artist',
      reason: 'Legacy',
      created_by: new mongoose.Types.ObjectId(),
    });

    await db.collection('queue_items').insertMany([
      { track_id: ytTrackId, position: 1, status: 'QUEUED' },
      { track_id: itunesTrackId, position: 2, status: 'QUEUED' },
    ]);

    await db.collection('playback_history').insertOne({
      track_id: ytTrackId,
      requested_by: new mongoose.Types.ObjectId(),
      status: 'PLAYED',
      started_at: new Date(),
    });

    await db.collection('settings').insertOne({
      request_limit: 3,
      cooldown_duration: 5,
      recently_played_duration: 90,
      max_track_duration: 360000,
      moderation_mode: 'STRICT',
      explicit_policy: 'AUTO_REJECT',
    });

    const summary = await migrateV2(db);
    expect(summary.usersUpdated).toBe(2);
    expect(summary.tracksMigrated).toBe(1);
    expect(summary.legacyTracksRemoved).toBe(1);
    expect(summary.blacklistsUpdated).toBe(1);
    expect(summary.queueItemsUpdated).toBe(1);
    expect(summary.playbackHistoryUpdated).toBe(1);
    expect(summary.settingsUpdated).toBe(1);

    const users = await User.find({}).lean();
    expect(users.every((u) => u.role === 'ADMIN')).toBe(true);

    const rawTrack = await db.collection('tracks').findOne({ _id: ytTrackId });
    expect(rawTrack.video_id).toBe('dQw4w9WgXcQ');
    expect(rawTrack.channel).toBe('Rick');
    expect(rawTrack.duration).toBe(212);
    expect(rawTrack.album).toBeUndefined();
    expect(rawTrack.explicit).toBeUndefined();
    expect(rawTrack.preview_url).toBeUndefined();

    const bl = await Blacklist.findOne({});
    expect(bl.type).toBe('CHANNEL');

    const qi = await QueueItem.find({});
    expect(qi).toHaveLength(1);
    expect(qi[0].status).toBe('WAITING');

    const setting = await Setting.findOne({});
    expect(setting.guest_request_limit).toBe(3);
    expect(setting.student_cooldown_minutes).toBe(5);
    expect(setting.max_track_duration_seconds).toBe(360);
    expect(setting.age_restricted_policy).toBe('AUTO_REJECT');
  });
});
