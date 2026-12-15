const { execFile } = require('child_process');
const { env } = require('../config/env');
const TtlCache = require('../utils/ttlCache');
const AppError = require('../utils/appError');

const YOUTUBE_VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const MIN_QUERY_LENGTH = 2;
const MAX_QUERY_LENGTH = 100;
const MAX_TITLE_LENGTH = 160;
const MAX_CHANNEL_LENGTH = 80;

function isValidVideoId(videoId) {
  return typeof videoId === 'string' && YOUTUBE_VIDEO_ID_REGEX.test(videoId);
}

function clampText(text, maxLen, fallback) {
  const clean = typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : '';
  if (!clean) return fallback;
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 1)}…` : clean;
}

function buildThumbnailUrl(videoId) {
  return isValidVideoId(videoId) ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : '';
}

function sanitizeSearchQuery(rawQuery) {
  if (typeof rawQuery !== 'string') {
    throw new AppError(400, 'Search query must be a string.', 'INVALID_QUERY');
  }
  const cleaned = rawQuery.replace(/[\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (cleaned.length < MIN_QUERY_LENGTH) {
    throw new AppError(
      400,
      `Search query must be at least ${MIN_QUERY_LENGTH} characters.`,
      'QUERY_TOO_SHORT'
    );
  }
  if (cleaned.length > MAX_QUERY_LENGTH) {
    throw new AppError(
      400,
      `Search query must not exceed ${MAX_QUERY_LENGTH} characters.`,
      'QUERY_TOO_LONG'
    );
  }
  return cleaned;
}

class YtdlpService {
  constructor({
    ytdlpPath = null,
    timeoutMs = null,
    maxConcurrent = null,
    cacheTtlMs = null,
    execFileFn = execFile,
  } = {}) {
    this.ytdlpPath = ytdlpPath;
    this.timeoutMs = timeoutMs;
    this.maxConcurrent = maxConcurrent;
    this.execFileFn = execFileFn;
    const ttl = cacheTtlMs || env.searchCacheTtlMs;
    this.searchCache = new TtlCache({ defaultTtlMs: ttl, maxEntries: 250 });
    this.metadataCache = new TtlCache({ defaultTtlMs: ttl, maxEntries: 250 });
    this.activeCount = 0;
    this.waitQueue = [];
  }

  async _acquireSlot() {
    const limit = this.maxConcurrent || env.ytdlpMaxConcurrent;
    if (this.activeCount < limit) {
      this.activeCount++;
      return;
    }
    await new Promise((resolve) => this.waitQueue.push(resolve));
    this.activeCount++;
  }

  _releaseSlot() {
    this.activeCount = Math.max(0, this.activeCount - 1);
    const next = this.waitQueue.shift();
    if (next) next();
  }

  /**
   * Execute yt-dlp with argument array and shell: false (never invokes a shell).
   */
  async _runYtdlp(args) {
    await this._acquireSlot();
    try {
      const execArgs = process.env.SSL_CERT_FILE
        ? [...args, '--compat-options', 'no-certifi']
        : args;
      const binPath = this.ytdlpPath || env.ytdlpPath;
      const timeout = this.timeoutMs || env.ytdlpTimeoutMs;

      return await new Promise((resolve, reject) => {
        this.execFileFn(
          binPath,
          execArgs,
          {
            shell: false,
            timeout,
            maxBuffer: 10 * 1024 * 1024,
            windowsHide: true,
          },
          (error, stdout, stderr) => {
            if (error) {
              if (error.killed || error.signal === 'SIGTERM' || error.code === 'ETIMEDOUT') {
                return reject(
                  new AppError(504, 'YouTube search timed out. Please try again.', 'PROVIDER_TIMEOUT')
                );
              }
              const errText = String(stderr || error.message || '');
              console.error('[ytdlp.service] execution error:', errText.slice(0, 500));

              if (
                /Video unavailable|Private video|This video has been removed|not available/i.test(
                  errText
                )
              ) {
                return reject(
                  new AppError(
                    404,
                    'Video is unavailable, private, or has been removed.',
                    'VIDEO_UNAVAILABLE'
                  )
                );
              }
              return reject(
                new AppError(
                  502,
                  'Unable to retrieve music data from YouTube at the moment.',
                  'PROVIDER_ERROR'
                )
              );
            }

            try {
              const parsed = JSON.parse(stdout);
              return resolve(parsed);
            } catch (parseErr) {
              console.error('[ytdlp.service] Failed to parse JSON output:', parseErr.message);
              return reject(
                new AppError(
                  502,
                  'Unable to retrieve music data from YouTube at the moment.',
                  'PROVIDER_ERROR'
                )
              );
            }
          }
        );
      });
    } finally {
      this._releaseSlot();
    }
  }

  async search(query, limit = 10) {
    const cleanQuery = sanitizeSearchQuery(query);
    const safeLimit = Math.min(Math.max(Number(limit) || 10, 1), 20);
    const cacheKey = `${cleanQuery.toLowerCase()}::${safeLimit}`;

    const cachedResults = this.searchCache.get(cacheKey);
    if (cachedResults) {
      return { results: cachedResults, cached: true };
    }

    const args = [
      `ytsearch${safeLimit}:${cleanQuery}`,
      '--flat-playlist',
      '-J',
      '--no-warnings',
    ];

    const data = await this._runYtdlp(args);
    const entries = Array.isArray(data?.entries) ? data.entries : [];

    const results = entries
      .filter((item) => item && isValidVideoId(item.id))
      .map((item) => ({
        video_id: item.id,
        title: clampText(item.title, MAX_TITLE_LENGTH, 'Untitled Video'),
        channel: clampText(item.channel || item.uploader, MAX_CHANNEL_LENGTH, 'Unknown Channel'),
        thumbnail: buildThumbnailUrl(item.id),
        duration: typeof item.duration === 'number' ? Math.round(item.duration) : 0,
        provider: 'youtube',
      }));

    this.searchCache.set(cacheKey, results);
    return { results, cached: false };
  }

  async getTrackMetadata(videoId) {
    if (!isValidVideoId(videoId)) {
      throw new AppError(400, 'Invalid YouTube video_id format.', 'INVALID_VIDEO_ID');
    }

    const cached = this.metadataCache.get(videoId);
    if (cached) return cached;

    const url = `https://www.youtube.com/watch?v=${videoId}`;
    const args = ['-J', '--no-playlist', '--skip-download', '--no-warnings', url];

    const raw = await this._runYtdlp(args);
    if (!raw || !isValidVideoId(raw.id)) {
      throw new AppError(404, 'Video metadata not found.', 'VIDEO_UNAVAILABLE');
    }

    const liveStatus = raw.live_status || (raw.is_live ? 'is_live' : 'not_live');
    const isLive = Boolean(raw.is_live) || liveStatus === 'is_live' || liveStatus === 'is_upcoming';
    const availability = raw.availability || 'public';
    const isUnavailable = ['private', 'needs_auth', 'subscriber_only', 'unavailable'].includes(
      availability
    );
    const playableInEmbed = raw.playable_in_embed !== false && !isUnavailable;

    const metadata = {
      video_id: raw.id,
      title: clampText(raw.title, MAX_TITLE_LENGTH, 'Untitled Video'),
      channel: clampText(raw.channel || raw.uploader, MAX_CHANNEL_LENGTH, 'Unknown Channel'),
      thumbnail: buildThumbnailUrl(raw.id),
      duration: typeof raw.duration === 'number' ? Math.round(raw.duration) : 0,
      embeddable: playableInEmbed,
      age_limit: typeof raw.age_limit === 'number' ? raw.age_limit : 0,
      live_status: liveStatus,
      is_live: isLive,
      is_unavailable: isUnavailable,
      provider: 'youtube',
    };

    this.metadataCache.set(videoId, metadata);
    return metadata;
  }

  clearCache() {
    this.searchCache.clear();
    this.metadataCache.clear();
  }
}

let activeYtdlpService = new YtdlpService();

function getYtdlpService() {
  return activeYtdlpService;
}

function setYtdlpService(service) {
  activeYtdlpService = service;
}

module.exports = {
  YtdlpService,
  isValidVideoId,
  clampText,
  buildThumbnailUrl,
  sanitizeSearchQuery,
  getYtdlpService,
  setYtdlpService,
};
