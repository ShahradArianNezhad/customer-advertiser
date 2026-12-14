'use strict';

const os = require('os');
const path = require('path');
const fs = require('fs');
const { test, before, after, beforeEach } = require('node:test');
const { initDatabase, closeAndReopen } = require('../db/database');
const { buildApp } = require('../index');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-key';

function tmpDbPath() {
  return path.join(os.tmpdir(), `clinic-test-${Date.now()}-${Math.random().toString(36).slice(2)}.db`);
}

// Initialize a fresh database for a test (resets the singleton).
function freshDb() {
  return initDatabase(tmpDbPath());
}

async function startApp() {
  const db = initDatabase(tmpDbPath());
  const app = buildApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const port = server.address().port;
  return { server, base: `http://localhost:${port}`, db };
}

function stopApp(ctx) {
  return new Promise((resolve) => {
    if (ctx && ctx.server) ctx.server.close(() => resolve());
    else resolve();
  });
}

// Minimal cookie-aware HTTP client.
async function request(base, method, route, { body, cookies } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookies) headers['Cookie'] = cookies;
  const res = await fetch(`${base}${route}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  let data = null;
  try { data = await res.json(); } catch (_) { /* no body */ }
  const setCookie = res.headers.get('set-cookie');
  return { status: res.status, data, setCookie };
}

function cookieFrom(setCookie) {
  if (!setCookie) return null;
  const part = Array.isArray(setCookie) ? setCookie[0] : setCookie;
  return part.split(';')[0];
}

// Clear all business data and reset settings to defaults so tests within a file
// don't leak state into each other. Keeps the admin user and tier config.
function resetAllData() {
  const { getDb, initDatabase, closeAndReopen, getDbPath } = require('../db/database');
  const d = getDb();
  const tables = [
    'campaign_recipients', 'campaigns', 'sms_templates',
    'loyalty_transactions', 'payments', 'treatments',
    'customers', 'audit_logs', 'revoked_tokens', 'backups'
  ];
  for (const t of tables) {
    try { d.db.exec(`DELETE FROM ${t}`); } catch (e) { /* ignore */ }
  }
  // Reset settings to defaults (matches database.js defaultSettings).
  d.db.exec('DELETE FROM settings');
  const env = process.env;
  const defaults = [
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
  const stmt = d.db.prepare('INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)');
  const now = new Date().toISOString();
  for (const [k, v] of defaults) stmt.run(k, v, now);
}

module.exports = { test, before, after, beforeEach, freshDb, startApp, stopApp, request, cookieFrom, tmpDbPath, resetAllData };
