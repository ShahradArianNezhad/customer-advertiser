'use strict';

const db = require('../db/database').getDb;
const { safeJsonParse } = require('../lib/utils');

// Keys that should never be returned to the browser in plain form.
const SECRET_KEYS = ['sms_api_key'];

function getAll() {
  const rows = db().prepare('SELECT key, value FROM settings').all();
  const out = {};
  for (const r of rows) out[r.key] = safeJsonParse(r.value, r.value);
  return out;
}

function get(key, fallback) {
  const row = db().prepare('SELECT value FROM settings WHERE key = ?').get(key);
  if (!row) return fallback;
  return safeJsonParse(row.value, row.value);
}

function set(key, value) {
  const serialized = typeof value === 'string' ? value : JSON.stringify(value);
  const now = new Date().toISOString();
  db().prepare(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  ).run(key, serialized, now);
  return get(key);
}

function setMany(map) {
  const now = new Date().toISOString();
  const stmt = db().prepare(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  );
  const tx = db().transaction((entries) => {
    for (const [k, v] of entries) {
      const serialized = typeof v === 'string' ? v : JSON.stringify(v);
      stmt.run(k, serialized, now);
    }
  });
  tx(Object.entries(map));
  return getAll();
}

// Returns public settings (secrets masked).
function getPublic() {
  const all = getAll();
  for (const k of SECRET_KEYS) {
    if (all[k]) all[k] = '********';
  }
  return all;
}

// Returns only the SMS config needed by the server to send.
function getSmsConfig() {
  const sender = get('sms_sender', '');
  const line = get('sms_line', '');
  return {
    provider: get('sms_provider', 'mock'),
    apiKey: get('sms_api_key', ''),
    sender: sender || line || '',
    line: line || sender || '',
    testMode: String(get('sms_test_mode', 'true')) === 'true'
  };
}

// Loyalty point earning configuration.
function getLoyaltyConfig() {
  return {
    pointsPerUnit: Number(get('loyalty_points_per_unit', 1)),
    unitToman: Number(get('loyalty_unit_toman', 100000)),
    bonusRules: safeJsonParse(get('bonus_rules', '[]'), []),
    repeatVisitBonus: safeJsonParse(get('repeat_visit_bonus', '{}'), {}),
    birthdayPoints: Number(get('birthday_points', 0)),
    pointExpirationDays: Number(get('point_expiration_days', 0))
  };
}

module.exports = {
  getAll,
  get,
  set,
  setMany,
  getPublic,
  getSmsConfig,
  getLoyaltyConfig,
  SECRET_KEYS
};
