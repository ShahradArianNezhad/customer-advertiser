'use strict';

const db = require('../db/database').getDb;
const { verifyToken } = require('../lib/auth');

function getTokenFromRequest(req) {
  if (req.cookies && req.cookies.token) return req.cookies.token;
  const h = req.headers.authorization || '';
  if (h.startsWith('Bearer ')) return h.slice(7);
  return null;
}

// Returns true if the token payload's jti has been revoked (e.g. on logout).
function isTokenRevoked(payload) {
  if (!payload || !payload.jti) return false;
  const row = db().prepare('SELECT jti FROM revoked_tokens WHERE jti = ?').get(payload.jti);
  return !!row;
}

// Populates req.user if a valid token is present, but does not block.
function attachUser(req, res, next) {
  const token = getTokenFromRequest(req);
  const payload = token ? verifyToken(token) : null;
  if (payload && !isTokenRevoked(payload)) {
    const user = db().prepare('SELECT id, username, full_name, role, active FROM users WHERE id = ?').get(payload.id);
    if (user && user.active) req.user = user;
  }
  next();
}

// Blocks the request unless authenticated.
function requireAuth(req, res, next) {
  const token = getTokenFromRequest(req);
  const payload = token ? verifyToken(token) : null;
  if (!payload || isTokenRevoked(payload)) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  const user = db().prepare('SELECT id, username, full_name, role, active FROM users WHERE id = ?').get(payload.id);
  if (!user || !user.active) return res.status(401).json({ error: 'Account is inactive or not found.' });
  req.user = user;
  next();
}

// Blocks unless the authenticated user is an admin.
function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Administrator access required.' });
    }
    next();
  });
}

// Revoke a token (used on logout) so it cannot be reused even if captured.
function revokeToken(payload) {
  if (!payload || !payload.jti || !payload.exp) return;
  db().prepare('INSERT OR REPLACE INTO revoked_tokens (jti, expires_at, revoked_at) VALUES (?, ?, ?)').run(
    payload.jti,
    new Date(payload.exp * 1000).toISOString(),
    new Date().toISOString()
  );
}

module.exports = { attachUser, requireAuth, requireAdmin, getTokenFromRequest, revokeToken };
