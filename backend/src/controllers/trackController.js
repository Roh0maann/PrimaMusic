const Track = require('../models/Track');
const https = require('https');

// Helper: fetch URL and return parsed JSON
const fetchJSON = (url) => {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      let data = '';
      res.on('data', chunk => (data += chunk));
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
};

// Map iTunes result to our Track schema shape
const mapItunesTrack = (item) => ({
  provider_track_id: String(item.trackId),
  title: item.trackName || 'Unknown Title',
  artist: item.artistName || 'Unknown Artist',
  album: item.collectionName || null,
  // Replace 100x100 thumb with 300x300 for better quality cover
  cover: item.artworkUrl100
    ? item.artworkUrl100.replace('100x100bb', '300x300bb')
    : null,
  preview_url: item.previewUrl || null,
  duration: item.trackTimeMillis || 0,
  explicit: item.trackExplicitness === 'explicit',
  provider: 'iTunes',
});

// @desc  Search tracks via iTunes API, fallback to local DB
// @route GET /api/tracks/search?q=<query>&limit=<n>
// @access Private
const searchTracks = async (req, res) => {
  try {
    const { q, limit = 15 } = req.query;

    if (!q || q.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Query harus minimal 2 karakter.',
      });
    }

    const term = encodeURIComponent(q.trim());
    const safeLimit = Math.min(Number(limit) || 15, 50);

    // ── 1. Cari ke iTunes API ────────────────────────────────────
    const itunesUrl = `https://itunes.apple.com/search?term=${term}&entity=song&limit=${safeLimit}&country=ID`;
    const itunesData = await fetchJSON(itunesUrl);

    let tracks = [];

    if (itunesData.results && itunesData.results.length > 0) {
      // Filter hanya item yang punya trackId (skip album/artist-only results)
      tracks = itunesData.results
        .filter(item => item.kind === 'song' && item.trackId)
        .map(mapItunesTrack)
        .filter(t => t.preview_url); // Hanya ambil yang punya preview audio
    } else {
      // ── 2. Fallback ke DB lokal jika iTunes kosong ────────────
      const regex = new RegExp(q.trim(), 'i');
      const localTracks = await Track.find({
        $or: [{ title: regex }, { artist: regex }, { album: regex }],
      })
        .limit(safeLimit)
        .lean();

      tracks = localTracks;
    }

    return res.status(200).json({
      success: true,
      source: itunesData.results?.length > 0 ? 'itunes' : 'local_db',
      count: tracks.length,
      data: tracks,
    });
  } catch (err) {
    console.error('[trackController.searchTracks]', err);
    return res.status(500).json({ success: false, message: 'Gagal mencari lagu.' });
  }
};

// @desc  Get track detail by provider_track_id
// @route GET /api/tracks/:provider_track_id
// @access Private
const getTrackById = async (req, res) => {
  try {
    const track = await Track.findOne({ provider_track_id: req.params.id }).lean();
    if (!track) {
      return res.status(404).json({ success: false, message: 'Track tidak ditemukan.' });
    }
    return res.status(200).json({ success: true, data: track });
  } catch (err) {
    console.error('[trackController.getTrackById]', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

module.exports = { searchTracks, getTrackById };
