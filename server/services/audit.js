'use strict';

const db = require('../db/database').getDb;

// Append an audit log entry. `user` is the authenticated request user (or null).
function logAudit({ user, action, entity, entityId, details, ip }) {
  const d = db();
  d.prepare(
    `INSERT INTO audit_logs (user_id, username, action, entity, entity_id, details, ip, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    user ? user.id : null,
    user ? user.username : 'system',
    action,
    entity || null,
    entityId != null ? entityId : null,
    details != null ? (typeof details === 'string' ? details : JSON.stringify(details)) : null,
    ip || null,
    new Date().toISOString()
  );
}

function list({ limit = 100, offset = 0, action, entity } = {}) {
  const d = db();
  let where = '1=1';
  const params = [];
  if (action) { where += ' AND action = ?'; params.push(action); }
  if (entity) { where += ' AND entity = ?'; params.push(entity); }
  const rows = d.prepare(
    `SELECT * FROM audit_logs WHERE ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`
  ).all(...params, limit, offset);
  return rows;
}

module.exports = { logAudit, list };
