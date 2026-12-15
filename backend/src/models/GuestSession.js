const mongoose = require('mongoose');

const guestSessionSchema = new mongoose.Schema(
  {
    guest_id: { type: String, required: true, unique: true },
    ip_hash: { type: String, default: '' },
    quota_date: { type: String, required: true }, // YYYY-MM-DD in WITA (UTC+8)
    request_count: { type: Number, default: 0, min: 0 },
    last_request_at: { type: Date, default: null },
    created_at: { type: Date, default: Date.now },
    expires_at: { type: Date, required: true },
  },
  {
    collection: 'guest_sessions',
  }
);

guestSessionSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('GuestSession', guestSessionSchema);
