/**
 * Abstract base class for Music Providers.
 * Allows swapping YouTubeProvider for another provider without changing core services.
 */
class MusicProvider {
  /**
   * Search tracks by keyword query.
   * @param {string} _query
   * @param {number} [_limit]
   * @returns {Promise<{ results: Array<object>, cached: boolean }>}
   */
  async search(_query, _limit) {
    throw new Error('MusicProvider.search() must be implemented by subclass.');
  }

  /**
   * Retrieve full track metadata by provider video/track ID.
   * @param {string} _videoId
   * @returns {Promise<object>}
   */
  async getTrackMetadata(_videoId) {
    throw new Error('MusicProvider.getTrackMetadata() must be implemented by subclass.');
  }
}

module.exports = MusicProvider;
