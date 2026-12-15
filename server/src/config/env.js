const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

let envLoaded = false;

/**
 * Load environment variables from server/.env or workspace root .env (without overriding existing env vars).
 */
function loadEnv() {
  if (envLoaded || process.env.NODE_ENV === 'test') return;
  envLoaded = true;

  const candidates = [
    path.resolve(__dirname, '../../.env'),
    path.resolve(__dirname, '../../../.env'),
  ];

  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      dotenv.config({ path: filePath, quiet: true });
      break;
    }
  }
}

const env = {
  get nodeEnv() {
    return process.env.NODE_ENV || 'development';
  },
  get port() {
    return Number(process.env.PORT) || 5000;
  },
  get clientUrl() {
    return process.env.CLIENT_URL || 'http://localhost:5173';
  },
  get useMemoryDb() {
    return process.env.USE_MEMORY_DB === 'true';
  },
  get mongoUri() {
    return process.env.MONGO_URI || 'mongodb://localhost:27017/campus_music_db';
  },
  get jwtSecret() {
    return process.env.JWT_SECRET || '';
  },
  get jwtExpiresIn() {
    return process.env.JWT_EXPIRES_IN || '7d';
  },
  get cookieSecret() {
    return process.env.COOKIE_SECRET || process.env.JWT_SECRET || '';
  },
  get cookieSecure() {
    return process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production';
  },
  get cookieSameSite() {
    return process.env.COOKIE_SAMESITE || 'lax';
  },
  get ytdlpPath() {
    return process.env.YTDLP_PATH || 'yt-dlp';
  },
  get ytdlpTimeoutMs() {
    return Number(process.env.YTDLP_TIMEOUT_MS) || 15000;
  },
  get ytdlpMaxConcurrent() {
    return Number(process.env.YTDLP_MAX_CONCURRENT) || 3;
  },
  get searchCacheTtlMs() {
    return Number(process.env.SEARCH_CACHE_TTL_MS) || 5 * 60 * 1000;
  },
};

module.exports = { loadEnv, env };
