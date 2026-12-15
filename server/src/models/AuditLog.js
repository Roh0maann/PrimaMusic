const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    actor_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    actor_type: {
      type: String,
      enum: ['ADMIN', 'STUDENT', 'GUEST', 'SYSTEM'],
      required: true,
    },
    action: { type: String, required: true, trim: true },
    target: { type: String, default: null },
    detail: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  {
    collection: 'audit_logs',
    timestamps: { createdAt: 'created_at', updatedAt: false },
  }
);

auditLogSchema.index({ created_at: -1 });
auditLogSchema.index({ actor_type: 1, action: 1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
