const AuditLog = require('../models/AuditLog');

/**
 * Write an audit record without interrupting the primary request flow on failure.
 */
async function logAudit({ actor_id = null, actor_type, action, target = null, detail = null }) {
  try {
    return await AuditLog.create({
      actor_id,
      actor_type,
      action,
      target: target ? String(target) : null,
      detail,
    });
  } catch (err) {
    console.error('[AuditLog] Failed to record audit entry:', err.message);
    return null;
  }
}

module.exports = { logAudit };
