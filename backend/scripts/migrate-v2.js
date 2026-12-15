const mongoose = require('mongoose');
const dotenv = require('dotenv');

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

const YOUTUBE_VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

async function copyLegacyCollectionIfNeeded(db, legacyName, targetName) {
  const collections = await db.listCollections({ name: legacyName }).toArray();
  if (collections.length === 0) return 0;

  const legacyCol = db.collection(legacyName);
  const targetCol = db.collection(targetName);
  const docs = await legacyCol.find({}).toArray();
  let migrated = 0;

  for (const doc of docs) {
    const exists = await targetCol.findOne({ _id: doc._id });
    if (!exists) {
      await targetCol.insertOne(doc);
      migrated++;
    }
  }
  await legacyCol.drop();
  return migrated;
}

/**
 * Migrate legacy PrimaMusic v1.x data to SRS/SDS v2.0 schema.
 * @param {import('mongoose').mongo.Db} [db]
 */
async function migrateV2(db = mongoose.connection.db) {
  if (!db) {
    throw new Error('MongoDB connection is not established.');
  }

  const summary = {
    usersUpdated: 0,
    legacyCollectionsMigrated: {},
    tracksMigrated: 0,
    legacyTracksRemoved: 0,
    blacklistsUpdated: 0,
    queueItemsUpdated: 0,
    playbackHistoryUpdated: 0,
    settingsUpdated: 0,
  };

  // 0. Move legacy Mongoose-default collection names if present
  const collectionMoves = [
    ['songrequests', 'song_requests'],
    ['queueitems', 'queue_items'],
    ['playbackhistories', 'playback_history'],
    ['moderationlogs', 'moderation_logs'],
  ];
  for (const [legacyName, targetName] of collectionMoves) {
    const moved = await copyLegacyCollectionIfNeeded(db, legacyName, targetName);
    if (moved > 0) summary.legacyCollectionsMigrated[legacyName] = moved;
  }

  // 1. Users: OPERATOR / SUPER_ADMIN -> ADMIN
  const usersCol = db.collection('users');
  const roleRes = await usersCol.updateMany(
    { role: { $in: ['OPERATOR', 'SUPER_ADMIN'] } },
    { $set: { role: 'ADMIN' } }
  );
  await usersCol.updateMany(
    { student_id: '' },
    { $set: { student_id: null } }
  );
  summary.usersUpdated = roleRes.modifiedCount;

  // 2. Tracks: migrate YouTube tracks, remove non-YouTube legacy tracks (e.g. iTunes), strip album/explicit/preview_url
  const tracksCol = db.collection('tracks');
  const allTracks = await tracksCol.find({}).toArray();
  const removedTrackIds = [];

  for (const t of allTracks) {
    const candidateVideoId = t.video_id || t.provider_track_id;
    if (candidateVideoId && YOUTUBE_VIDEO_ID_REGEX.test(String(candidateVideoId))) {
      const durationSec =
        typeof t.duration === 'number' && t.duration > 10000
          ? Math.round(t.duration / 1000)
          : (t.duration || 0);

      await tracksCol.updateOne(
        { _id: t._id },
        {
          $set: {
            video_id: String(candidateVideoId),
            channel: t.channel || t.artist || 'Unknown Channel',
            thumbnail: t.thumbnail || t.cover || '',
            duration: durationSec,
            embeddable: t.embeddable !== undefined ? Boolean(t.embeddable) : true,
            age_limit: typeof t.age_limit === 'number' ? t.age_limit : 0,
            provider: 'youtube',
            fetched_at: t.fetched_at || t.createdAt || new Date(),
          },
          $unset: {
            provider_track_id: '',
            artist: '',
            album: '',
            cover: '',
            preview_url: '',
            explicit: '',
          },
        }
      );
      summary.tracksMigrated++;
    } else {
      removedTrackIds.push(t._id);
    }
  }

  if (removedTrackIds.length > 0) {
    await tracksCol.deleteMany({ _id: { $in: removedTrackIds } });
    await db.collection('queue_items').deleteMany({ track_id: { $in: removedTrackIds } });
    await db.collection('song_requests').deleteMany({ track_id: { $in: removedTrackIds } });
    summary.legacyTracksRemoved = removedTrackIds.length;
  }

  // Drop legacy provider_track_id index if present
  try {
    const trackIndexes = await tracksCol.indexes();
    if (trackIndexes.some((idx) => idx.name === 'provider_track_id_1')) {
      await tracksCol.dropIndex('provider_track_id_1');
    }
  } catch {
    // Collection may not exist yet
  }

  // 3. SongRequests: ensure guest_id field exists (nullable)
  await db.collection('song_requests').updateMany(
    { guest_id: { $exists: false } },
    { $set: { guest_id: null } }
  );

  // 4. Blacklists: TRACK -> VIDEO, ARTIST -> CHANNEL
  const blacklistsCol = db.collection('blacklists');
  const blTrackRes = await blacklistsCol.updateMany(
    { type: 'TRACK' },
    { $set: { type: 'VIDEO' } }
  );
  const blArtistRes = await blacklistsCol.updateMany(
    { type: 'ARTIST' },
    { $set: { type: 'CHANNEL' } }
  );
  summary.blacklistsUpdated = blTrackRes.modifiedCount + blArtistRes.modifiedCount;

  // 5. QueueItems: QUEUED -> WAITING
  const qRes = await db.collection('queue_items').updateMany(
    { status: 'QUEUED' },
    { $set: { status: 'WAITING' } }
  );
  summary.queueItemsUpdated = qRes.modifiedCount;

  // 6. PlaybackHistory: requested_by -> requested_by_user
  const phCol = db.collection('playback_history');
  const phDocs = await phCol.find({ requested_by: { $exists: true } }).toArray();
  for (const ph of phDocs) {
    await phCol.updateOne(
      { _id: ph._id },
      {
        $set: {
          requested_by_user: ph.requested_by || null,
          requested_by_guest: ph.requested_by_guest || null,
        },
        $unset: { requested_by: '' },
      }
    );
    summary.playbackHistoryUpdated++;
  }

  // 7. Settings: migrate v1 fields to v2 schema
  const settingsCol = db.collection('settings');
  const settingDocs = await settingsCol.find({}).toArray();
  for (const s of settingDocs) {
    const hasLegacy =
      s.request_limit !== undefined ||
      s.cooldown_duration !== undefined ||
      s.recently_played_duration !== undefined ||
      s.max_track_duration !== undefined ||
      s.explicit_policy !== undefined;

    if (hasLegacy || s.guest_request_limit === undefined) {
      await settingsCol.updateOne(
        { _id: s._id },
        {
          $set: {
            guest_request_limit: s.guest_request_limit ?? s.request_limit ?? 2,
            student_request_limit: s.student_request_limit ?? 10,
            guest_cooldown_minutes: s.guest_cooldown_minutes ?? 10,
            student_cooldown_minutes: s.student_cooldown_minutes ?? s.cooldown_duration ?? 2,
            recently_played_minutes: s.recently_played_minutes ?? s.recently_played_duration ?? 120,
            max_track_duration_seconds:
              s.max_track_duration_seconds ??
              (typeof s.max_track_duration === 'number'
                ? Math.max(1, Math.round(s.max_track_duration / 1000))
                : 420),
            moderation_mode: s.moderation_mode || 'HYBRID',
            age_restricted_policy:
              s.age_restricted_policy ||
              (s.explicit_policy === 'AUTO_REJECT' ? 'AUTO_REJECT' : 'MANUAL_REVIEW'),
            request_status: s.request_status || 'OPEN',
            schedule: Array.isArray(s.schedule) ? s.schedule : [],
          },
          $unset: {
            request_limit: '',
            cooldown_duration: '',
            recently_played_duration: '',
            max_track_duration: '',
            explicit_policy: '',
          },
        }
      );
      summary.settingsUpdated++;
    }
  }

  // 8. Sync all v2 Mongoose indexes
  const models = [
    User,
    GuestSession,
    Track,
    SongRequest,
    QueueItem,
    PlaybackHistory,
    Blacklist,
    ModerationLog,
    PlaylistItem,
    AuditLog,
    Setting,
  ];
  await Promise.all(models.map((m) => m.syncIndexes()));

  return summary;
}

if (require.main === module) {
  dotenv.config();
  (async () => {
    try {
      const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/campus_music_db';
      await mongoose.connect(uri);
      console.log('[Migrate v2] Connected to MongoDB');
      const result = await migrateV2();
      console.log('[Migrate v2] Completed:', JSON.stringify(result, null, 2));
      process.exit(0);
    } catch (err) {
      console.error('[Migrate v2] Failed:', err);
      process.exit(1);
    }
  })();
}

module.exports = { migrateV2 };
