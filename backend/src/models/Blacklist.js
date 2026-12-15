const mongoose = require('mongoose');

const blacklistSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['VIDEO', 'CHANNEL', 'KEYWORD'],
      required: true,
    },
    reference_id: { type: String, default: null, trim: true },
    name: { type: String, required: true, trim: true },
    reason: { type: String, default: '', trim: true },
    created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  {
    collection: 'blacklists',
    timestamps: { createdAt: 'created_at', updatedAt: false },
  }
);

blacklistSchema.index({ type: 1, reference_id: 1 });

module.exports = mongoose.model('Blacklist', blacklistSchema);
