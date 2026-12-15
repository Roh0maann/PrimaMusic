const { execFile } = require('child_process');
const MusicProvider = require('./MusicProvider');
const TtlCache = require('../utils/ttlCache');

const YOUTUBE_VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const MAX_QUERY_LENGTH = 100;
const MIN_QUERY_LENGTH = 2;

class ProviderValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ProviderValidationError';
    this.statusCode = 400;
  }
}

class ProviderNotFoundError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ProviderNotFoundError';
    this.statusCode = 404;
  }
}

class ProviderTimeoutError extends Error {
  constructor(message = 'Music provider request timed out.') {
    super(message);
    this.name = 'ProviderTimeoutError';
    this.statusCode = 504;
  }
}

class ProviderUpstreamError extends Error {
  constructor(message = 'Unable to retrieve music data from YouTube at the moment.') {
    super(message);
    this.name = 'ProviderUpstreamError';
    this.statusCode = 502;
  }
}

function isValidVideoId(videoId) {
  return typeof videoId === 'string' && YOUTUBE_VIDEO_ID_REGEX.test(videoId);
}

function sanitizeSearchQuery(rawQuery) {
  if (typeof rawQuery !== 'string') {
    throw new ProviderValidationError('Search query must be a string.');
  }
  // Remove control characters; shell metacharacters are safe since execFile uses shell: false
  const cleaned = rawQuery.replace(/[\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (cleaned.length < MIN_QUERY_LENGTH) {
    throw new ProviderValidationError(`Search query must be at least ${MIN_QUERY_LENGTH} characters.`);
  }
  if (cleaned.length > MAX_QUERY_LENGTH) {
    throw new ProviderValidationError(`Search query must not exceed ${MAX_QUERY_LENGTH} characters.`);
  }
  return cleaned;
}

class YouTubeProvider extends MusicProvider {
  constructor({
    ytdlpPath = process.env.YTDLP_PATH || 'yt-dlp',
    timeoutMs = Number(process.env.YTDLP_TIMEOUT_MS) || 15000,
    maxConcurrent = Number(process.env.YTDLP_MAX_CONCURRENT) || 3,
    cacheTtlMs = Number(process.env.SEARCH_CACHE_TTL_MS) || 5 * 60 * 1000,
    execFileFn = execFile,
  } = {}) {
    super();
    this.ytdlpPath = ytdlpPath;
    this.timeoutMs = timeoutMs;
    this.maxConcurrent = maxConcurrent;
    this.execFileFn = execFileFn;
    this.searchCache = new TtlCache({ defaultTtlMs: cacheTtlMs, maxEntries: 250 });
    this.metadataCache = new TtlCache({ defaultTtlMs: cacheTtlMs, maxEntries: 250 });
    this.activeCount = 0;
    this.waitQueue = [];
  }

  async _acquireSlot() {
    if (this.activeCount < this.maxConcurrent) {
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
      const binPath = this.ytdlpPath === 'yt-dlp' && process.env.YTDLP_PATH
        ? process.env.YTDLP_PATH
        : this.ytdlpPath;
      return await new Promise((resolve, reject) => {
        this.execFileFn(
          binPath,
          execArgs,
          {
            shell: false,
            timeout: this.timeoutMs,
            maxBuffer: 10 * 1024 * 1024,
            windowsHide: true,
          },
          (error, stdout, stderr) => {
            if (error) {
              if (error.killed || error.signal === 'SIGTERM' || error.code === 'ETIMEDOUT') {
                return reject(new ProviderTimeoutError('YouTube search timed out. Please try again.'));
              }
              const errText = String(stderr || error.message || '');
              console.error('[YouTubeProvider] yt-dlp execution error:', errText.slice(0, 500));

              if (/Video unavailable|Private video|This video has been removed|not available/i.test(errText)) {
                return reject(new ProviderNotFoundError('Video is unavailable, private, or has been removed.'));
              }
              return reject(new ProviderUpstreamError());
            }

            try {
              const parsed = JSON.parse(stdout);
              return resolve(parsed);
            } catch (parseErr) {
              console.error('[YouTubeProvider] Failed to parse yt-dlp JSON output:', parseErr.message);
              return reject(new ProviderUpstreamError());
            }
          }
        );
      });
    } finally {
      this._releaseSlot();
    }
  }

  _extractThumbnail(raw) {
    if (typeof raw?.thumbnail === 'string' && raw.thumbnail) return raw.thumbnail;
    if (Array.isArray(raw?.thumbnails) && raw.thumbnails.length > 0) {
      const sorted = [...raw.thumbnails].filter((t) => t?.url);
      if (sorted.length > 0) return sorted[sorted.length - 1].url;
    }
    if (isValidVideoId(raw?.id)) {
      return `https://i.ytimg.com/vi/${raw.id}/hqdefault.jpg`;
    }
    return '';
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
        title: item.title || 'Untitled Video',
        channel: item.channel || item.uploader || 'Unknown Channel',
        thumbnail: this._extractThumbnail(item),
        duration: typeof item.duration === 'number' ? Math.round(item.duration) : 0,
        provider: 'youtube',
      }));

    this.searchCache.set(cacheKey, results);
    return { results, cached: false };
  }

  async getTrackMetadata(videoId) {
    if (!isValidVideoId(videoId)) {
      throw new ProviderValidationError('Invalid YouTube video_id format.');
    }

    const cached = this.metadataCache.get(videoId);
    if (cached) return cached;

    const url = `https://www.youtube.com/watch?v=${videoId}`;
    const args = ['-J', '--no-playlist', '--skip-download', '--no-warnings', url];

    const raw = await this._runYtdlp(args);
    if (!raw || !isValidVideoId(raw.id)) {
      throw new ProviderNotFoundError('Video metadata not found.');
    }

    const liveStatus = raw.live_status || (raw.is_live ? 'is_live' : 'not_live');
    const isLive = Boolean(raw.is_live) || liveStatus === 'is_live' || liveStatus === 'is_upcoming';
    const availability = raw.availability || 'public';
    const isUnavailable = ['private', 'needs_auth', 'subscriber_only', 'unavailable'].includes(availability);
    const playableInEmbed = raw.playable_in_embed !== false && !isUnavailable;

    const metadata = {
      video_id: raw.id,
      title: raw.title || 'Untitled Video',
      channel: raw.channel || raw.uploader || 'Unknown Channel',
      thumbnail: this._extractThumbnail(raw),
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

// Default singleton provider instance (can be replaced in tests via setMusicProvider)
let activeProvider = new YouTubeProvider();

function getMusicProvider() {
  return activeProvider;
}

function setMusicProvider(provider) {
  activeProvider = provider;
}

module.exports = {
  YouTubeProvider,
  ProviderValidationError,
  ProviderNotFoundError,
  ProviderTimeoutError,
  ProviderUpstreamError,
  isValidVideoId,
  sanitizeSearchQuery,
  getMusicProvider,
  setMusicProvider,
};
