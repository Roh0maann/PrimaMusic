const mongoose = require('mongoose');

const moderationLogSchema = new mongoose.Schema(
  {
    request_id: { type: mongoose.Schema.Types.ObjectId, ref: 'SongRequest', required: true },
    moderator_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, enum: ['APPROVE', 'REJECT', 'REVIEW'], required: true },
    reason: { type: String, default: null },
  },
  {
    collection: 'moderation_logs',
    timestamps: { createdAt: 'created_at', updatedAt: false },
  }
);

moderationLogSchema.index({ request_id: 1, created_at: -1 });

module.exports = mongoose.model('ModerationLog', moderationLogSchema);
