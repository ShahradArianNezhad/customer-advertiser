'use strict';

const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');

const SCHEMA = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'employee',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS appointments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  duration INTEGER NOT NULL DEFAULT 30,
  service TEXT NOT NULL,
  notes TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'booked',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  email TEXT,
  date_of_birth TEXT,
  registration_date TEXT NOT NULL,
  notes TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  consent_sms INTEGER NOT NULL DEFAULT 1,
  opt_out INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  created_by INTEGER
);

CREATE TABLE IF NOT EXISTS treatments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  date_performed TEXT NOT NULL,
  amount_paid REAL NOT NULL DEFAULT 0,
  notes TEXT DEFAULT '',
  specialist TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT,
  created_by INTEGER,
  payment_id INTEGER
);

CREATE TABLE IF NOT EXISTS treatment_photos (
  treatment_id INTEGER NOT NULL REFERENCES treatments(id) ON DELETE CASCADE,
  slot TEXT NOT NULL CHECK(slot IN ('before','after')),
  mime TEXT NOT NULL,
  image BLOB NOT NULL,
  PRIMARY KEY(treatment_id, slot)
);

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  treatment_id INTEGER REFERENCES treatments(id) ON DELETE SET NULL,
  amount REAL NOT NULL,
  type TEXT NOT NULL DEFAULT 'payment',
  method TEXT DEFAULT 'cash',
  description TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  created_by INTEGER
);

CREATE TABLE IF NOT EXISTS loyalty_tiers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  "order" INTEGER NOT NULL DEFAULT 0,
  criteria_type TEXT NOT NULL DEFAULT 'lifetime_spending',
  criteria_value REAL NOT NULL DEFAULT 0,
  color TEXT DEFAULT '#d6b8a5',
  is_default INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS loyalty_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  amount INTEGER NOT NULL,
  balance_after INTEGER NOT NULL DEFAULT 0,
  reason TEXT,
  reference TEXT,
  payment_id INTEGER,
  created_at TEXT NOT NULL,
  created_by INTEGER,
  expires_at TEXT
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS sms_templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL,
  created_by INTEGER
);

CREATE TABLE IF NOT EXISTS campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  template_id INTEGER,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  audience_filters TEXT,
  recipient_estimate INTEGER DEFAULT 0,
  excluded_consent INTEGER DEFAULT 0,
  scheduled_at TEXT,
  sent_at TEXT,
  provider TEXT,
  provider_response TEXT,
  created_at TEXT NOT NULL,
  created_by INTEGER
);

CREATE TABLE IF NOT EXISTS campaign_recipients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  customer_id INTEGER,
  phone TEXT NOT NULL,
  personalized_message TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  provider_message_id TEXT,
  error TEXT,
  sent_at TEXT
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  username TEXT,
  action TEXT NOT NULL,
  entity TEXT,
  entity_id INTEGER,
  details TEXT,
  ip TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS backups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  filename TEXT NOT NULL,
  path TEXT NOT NULL,
  size INTEGER,
  created_at TEXT NOT NULL,
  created_by INTEGER,
  note TEXT
);

CREATE TABLE IF NOT EXISTS revoked_tokens (
  jti TEXT PRIMARY KEY,
  expires_at TEXT NOT NULL,
  revoked_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_treatments_customer ON treatments(customer_id);
CREATE INDEX IF NOT EXISTS idx_payments_customer ON payments(customer_id);
CREATE INDEX IF NOT EXISTS idx_payments_treatment ON payments(treatment_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_customer ON loyalty_transactions(customer_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_status ON campaigns(status);
CREATE INDEX IF NOT EXISTS idx_recipients_campaign ON campaign_recipients(campaign_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
`;

// Thin wrapper around node:sqlite's DatabaseSync exposing a small subset of the
// better-sqlite3-style API the services rely on (prepare/run/get/all, exec,
// transaction, close).
class Statement {
  constructor(stmt) {
    this.stmt = stmt;
  }
  // Returns true when the call uses a single named-parameter object binding.
  _isNamed(args) {
    return args.length === 1 && args[0] && typeof args[0] === 'object' && !Array.isArray(args[0]);
  }
  run(...args) {
    const res = this._isNamed(args) ? this.stmt.run(args[0]) : this.stmt.run(...args);
    return { lastInsertRowid: Number(res.lastInsertRowid), changes: res.changes };
  }
  get(...args) {
    return this._isNamed(args) ? this.stmt.get(args[0]) : this.stmt.get(...args);
  }
  all(...args) {
    return this._isNamed(args) ? this.stmt.all(args[0]) : this.stmt.all(...args);
  }
}

class Conn {
  constructor(filePath) {
    this.db = new DatabaseSync(filePath);
    this.db.exec('PRAGMA journal_mode = WAL');
    this.db.exec('PRAGMA foreign_keys = ON');
    this.db.exec(SCHEMA);
  }
  exec(sql) {
    this.db.exec(sql);
    return this;
  }
  prepare(sql) {
    return new Statement(this.db.prepare(sql));
  }
  transaction(fn) {
    return (...args) => {
      this.db.exec('BEGIN');
      try {
        const result = fn(...args);
        this.db.exec('COMMIT');
        return result;
      } catch (e) {
        try { this.db.exec('ROLLBACK'); } catch (_) { /* ignore */ }
        throw e;
      }
    };
  }
  close() {
    try { this.db.close(); } catch (_) { /* ignore */ }
  }
  get native() {
    return this.db;
  }
}

let conn = null;
let dbPath = null;

function defaultSettings(env) {
  return [
    ['currency', 'Toman'],
    ['toman_to_rial', '10'],
    ['loyalty_points_per_unit', '1'],
    ['loyalty_unit_toman', '100000'],
    ['bonus_rules', JSON.stringify([
      { type: 'spending_milestone', threshold: 10000000, points: 100, label: 'رسیدن به ۱۰ میلیون تومان هزینه‌کرد' },
      { type: 'spending_milestone', threshold: 30000000, points: 300, label: 'رسیدن به ۳۰ میلیون تومان هزینه‌کرد' }
    ])],
    ['repeat_visit_bonus', JSON.stringify({ enabled: true, after_visits: 5, points: 25 })],
    ['birthday_points', '50'],
    ['birthday_reward_text', 'تولدتان مبارک! از {birthday_points} امتیاز وفاداری هدیه‌ای لذت ببرید.'],
    ['point_expiration_days', '0'],
    ['sms_provider', env.SMS_PROVIDER || (env.SMSIR_API_KEY ? 'smsir' : 'mock')],
    ['sms_api_key', env.SMS_API_KEY || env.SMSIR_API_KEY || ''],
    ['sms_sender', env.SMS_SENDER || env.SMSIR_LINE_NUMBER || ''],
    ['sms_line', env.SMS_LINE || env.SMSIR_LINE_NUMBER || ''],
    ['sms_test_mode', env.SMS_TEST_MODE !== undefined ? env.SMS_TEST_MODE : 'true'],
    ['sms_default_sender_name', env.CLINIC_NAME || 'دکتر ناهید داوودی'],
    ['clinic_name', env.CLINIC_NAME || 'کلینیک دکتر ناهید داوودی'],
    ['clinic_phone', env.CLINIC_PHONE || ''],
    ['clinic_address', env.CLINIC_ADDRESS || '']
  ];
}

// Default administrator credentials for the clinic. The password is only ever
// stored as a bcrypt hash (never plaintext) and this block is idempotent: once
// the `nahid` account exists it is never touched again on restart.
const DEFAULT_ADMIN_USERNAME = 'nahid';
const DEFAULT_ADMIN_PASSWORD = 'nahid123';
const DEFAULT_ADMIN_NAME = 'دکتر ناهید داوودی';

function seed(database, env) {
  const bcrypt = require('bcryptjs');
  const now = new Date().toISOString();

  // --- Default admin account (idempotent, no duplicates, no repeated resets) ---
  const existing = database.db
    .prepare('SELECT id, username, password_hash FROM users WHERE username = ?')
    .get(DEFAULT_ADMIN_USERNAME);
  if (!existing) {
    const legacy = database.db
      .prepare("SELECT id, password_hash FROM users WHERE username = 'admin'")
      .get();
    if (legacy && bcrypt.compareSync('admin123', legacy.password_hash)) {
      // Safe one-time migration: the legacy default admin (admin/admin123) is
      // renamed in place and re-hashed to the new default credentials. This
      // avoids creating a second administrator account.
      database.db
        .prepare('UPDATE users SET username = ?, password_hash = ?, full_name = ?, updated_at = ? WHERE id = ?')
        .run(DEFAULT_ADMIN_USERNAME, bcrypt.hashSync(DEFAULT_ADMIN_PASSWORD, 10), DEFAULT_ADMIN_NAME, now, legacy.id);
    } else {
      // Fresh database (or no legacy default account): create the admin once.
      const hash = bcrypt.hashSync(DEFAULT_ADMIN_PASSWORD, 10);
      database.db.prepare(
        `INSERT INTO users (username, password_hash, full_name, role, active, created_at, updated_at)
         VALUES (?, ?, ?, 'admin', 1, ?, ?)`
      ).run(DEFAULT_ADMIN_USERNAME, hash, DEFAULT_ADMIN_NAME, now, now);
    }
  }

  const settingCount = database.db.prepare('SELECT COUNT(*) AS c FROM settings').get().c;
  if (settingCount === 0) {
    const stmt = database.db.prepare('INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)');
    for (const [k, v] of defaultSettings(env)) {
      stmt.run(k, v, now);
    }
  } else {
    // Rebrand migration: replace legacy "Ziba" default branding in place.
    // Idempotent — once updated the values no longer match, so restarts are no-ops.
    database.db
      .prepare("UPDATE settings SET value = ?, updated_at = ? WHERE key = 'clinic_name' AND value = 'Ziba Beauty Clinic'")
      .run(env.CLINIC_NAME || 'کلینیک دکتر ناهید داوودی', now);
    database.db
      .prepare("UPDATE settings SET value = ?, updated_at = ? WHERE key = 'sms_default_sender_name' AND value = 'Ziba Clinic'")
      .run(env.CLINIC_NAME || 'دکتر ناهید داوودی', now);
    // Localize legacy English default texts (only when untouched defaults).
    database.db
      .prepare("UPDATE settings SET value = ?, updated_at = ? WHERE key = 'birthday_reward_text' AND value = 'Happy birthday! Enjoy {birthday_points} bonus loyalty points.'")
      .run('تولدتان مبارک! از {birthday_points} امتیاز وفاداری هدیه‌ای لذت ببرید.', now);
    database.db
      .prepare("UPDATE settings SET value = ?, updated_at = ? WHERE key = 'bonus_rules' AND value LIKE '%Reached 10,000,000 Toman lifetime%'")
      .run(JSON.stringify([
        { type: 'spending_milestone', threshold: 10000000, points: 100, label: 'رسیدن به ۱۰ میلیون تومان هزینه‌کرد' },
        { type: 'spending_milestone', threshold: 30000000, points: 300, label: 'رسیدن به ۳۰ میلیون تومان هزینه‌کرد' }
      ]), now);
  }

  const tierCount = database.db.prepare('SELECT COUNT(*) AS c FROM loyalty_tiers').get().c;
  if (tierCount === 0) {
    const stmt = database.db.prepare(
      `INSERT INTO loyalty_tiers (name, "order", criteria_type, criteria_value, color, is_default, active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`
    );
    stmt.run('Standard', 0, 'lifetime_spending', 0, '#cbd5e1', 1);
    stmt.run('Silver', 1, 'lifetime_spending', 5000000, '#c0c0c0', 0);
    stmt.run('Gold', 2, 'lifetime_spending', 20000000, '#d4af37', 0);
    stmt.run('VIP', 3, 'lifetime_spending', 60000000, '#b76e79', 0);
  }
}

function initDatabase(customPath) {
  const resolved = customPath || process.env.DATABASE_PATH || path.join(process.cwd(), 'data', 'clinic.db');
  const dir = path.dirname(resolved);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  dbPath = resolved;
  conn = new Conn(resolved);
  seed(conn, process.env);
  return conn;
}

function getDb() {
  if (!conn) initDatabase();
  return conn;
}

function getDbPath() {
  if (!dbPath) getDb();
  return dbPath;
}

// Used by backup/restore to safely swap the underlying file.
function closeAndReopen(newPath) {
  if (conn) {
    conn.close();
    conn = null;
  }
  dbPath = newPath || dbPath;
  conn = new Conn(dbPath);
  return conn;
}

// Close the current connection without reopening (used by restore before file swap).
function closeConnection() {
  if (conn) {
    conn.close();
    conn = null;
  }
}

module.exports = { initDatabase, getDb, getDbPath, closeAndReopen, closeConnection, SCHEMA, Conn };
