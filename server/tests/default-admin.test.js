'use strict';

// Default administrator credentials (nahid / nahid123):
// - credentials work and grant admin access
// - password is stored only as a bcrypt hash (never plaintext)
// - initialization is idempotent: restarts never create duplicate accounts
//   and never reset a password the operator has changed
// - credentials are never exposed through API responses

const { test, before, after } = require('./helpers');
const { startApp, stopApp, request, cookieFrom } = require('./helpers');
const { initDatabase, getDb, getDbPath, closeConnection } = require('../db/database');
const bcrypt = require('bcryptjs');

let ctx;

before(async () => { ctx = await startApp(); });
after(async () => { await stopApp(ctx); });

// Simulate an application restart against the same database file.
function restart() {
  closeConnection();
  initDatabase(getDbPath());
}

test('default credentials nahid/nahid123 log in as admin', async () => {
  const res = await request(ctx.base, 'POST', '/api/auth/login', {
    body: { username: 'nahid', password: 'nahid123' }
  });
  if (res.status !== 200) throw new Error('expected 200, got ' + res.status);
  if (res.data.user.role !== 'admin') throw new Error('expected admin role');
  if (res.data.user.username !== 'nahid') throw new Error('expected username nahid');
});

test('wrong password for the default account is rejected', async () => {
  const res = await request(ctx.base, 'POST', '/api/auth/login', {
    body: { username: 'nahid', password: 'not-the-password' }
  });
  if (res.status !== 401) throw new Error('expected 401, got ' + res.status);
});

test('password is stored as a bcrypt hash, never plaintext', () => {
  const d = getDb();
  const row = d.db.prepare('SELECT password_hash FROM users WHERE username = ?').get('nahid');
  if (!row) throw new Error('nahid account missing');
  if (!/^\$2[aby]\$/.test(row.password_hash)) {
    throw new Error('password_hash is not a bcrypt hash');
  }
  if (row.password_hash.includes('nahid123')) {
    throw new Error('plaintext password found in database');
  }
  if (!bcrypt.compareSync('nahid123', row.password_hash)) {
    throw new Error('bcrypt hash does not verify against the default password');
  }
});

test('credentials are not exposed by API responses', async () => {
  const login = await request(ctx.base, 'POST', '/api/auth/login', {
    body: { username: 'nahid', password: 'nahid123' }
  });
  const cookie = cookieFrom(login.setCookie);
  const me = await request(ctx.base, 'GET', '/api/auth/me', { cookies: cookie });
  const user = me.data && me.data.user;
  if (!user) throw new Error('no user payload');
  if ('password' in user || 'password_hash' in user) {
    throw new Error('password material leaked in /auth/me');
  }
  const users = await request(ctx.base, 'GET', '/api/users', { cookies: cookie });
  if (!Array.isArray(users.data)) throw new Error('expected users list');
  for (const u of users.data) {
    if ('password' in u || 'password_hash' in u) {
      throw new Error('password material leaked in /users');
    }
  }
});

test('restarting does not create duplicate administrator accounts', () => {
  restart();
  const d = getDb();
  const nahid = d.db.prepare('SELECT COUNT(*) AS c FROM users WHERE username = ?').get('nahid').c;
  const legacy = d.db.prepare("SELECT COUNT(*) AS c FROM users WHERE username = 'admin'").get().c;
  const admins = d.db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'admin'").get().c;
  if (nahid !== 1) throw new Error('expected exactly one nahid account, got ' + nahid);
  if (legacy !== 0) throw new Error('legacy admin account must not be re-created');
  if (admins !== 1) throw new Error('expected exactly one admin account, got ' + admins);
});

test('restarting does not reset a changed administrator password', async () => {
  const login = await request(ctx.base, 'POST', '/api/auth/login', {
    body: { username: 'nahid', password: 'nahid123' }
  });
  if (login.status !== 200) throw new Error('login failed: ' + login.status);
  const cookie = cookieFrom(login.setCookie);
  const changed = await request(ctx.base, 'POST', '/api/auth/change-password', {
    cookies: cookie,
    body: { current: 'nahid123', next: 'changedPass123' }
  });
  if (changed.status !== 200) throw new Error('change-password failed: ' + changed.status);

  restart(); // simulate an app restart after the operator changed the password

  const withNew = await request(ctx.base, 'POST', '/api/auth/login', {
    body: { username: 'nahid', password: 'changedPass123' }
  });
  if (withNew.status !== 200) throw new Error('changed password should still work after restart');

  const withDefault = await request(ctx.base, 'POST', '/api/auth/login', {
    body: { username: 'nahid', password: 'nahid123' }
  });
  if (withDefault.status !== 401) {
    throw new Error('default password was silently reset on restart');
  }

  // Restore the default password so later runs/tests start from the known state.
  const cookie2 = cookieFrom(withNew.setCookie);
  await request(ctx.base, 'POST', '/api/auth/change-password', {
    cookies: cookie2,
    body: { current: 'changedPass123', next: 'nahid123' }
  });
});
