const mongoose = require('mongoose');

const playlistItemSchema = new mongoose.Schema(
  {
    track_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Track', required: true },
    added_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    active: { type: Boolean, default: true },
  },
  {
    collection: 'playlist_items',
    timestamps: { createdAt: 'created_at', updatedAt: false },
  }
);

playlistItemSchema.index({ active: 1, created_at: 1 });

module.exports = mongoose.model('PlaylistItem', playlistItemSchema);
