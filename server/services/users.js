'use strict';

const db = require('../db/database').getDb;
const { hashPassword, verifyPassword, signToken } = require('../lib/auth');

function listUsers() {
  return db().prepare('SELECT id, username, full_name, role, active, created_at, updated_at FROM users ORDER BY id ASC').all();
}

function getUser(id) {
  return db().prepare('SELECT id, username, full_name, role, active, created_at, updated_at FROM users WHERE id = ?').get(id);
}

function getByUsername(username) {
  return db().prepare('SELECT * FROM users WHERE username = ?').get(username);
}

function authenticate(username, password) {
  const u = getByUsername(username);
  if (!u || !u.active) return null;
  if (!verifyPassword(password, u.password_hash)) return null;
  return u;
}

function createUser({ username, password, full_name, role, active }, createdBy) {
  const d = db();
  const existing = getByUsername(username);
  if (existing) {
    const err = new Error('این نام کاربری قبلاً ثبت شده است.');
    err.code = 'DUPLICATE_USER';
    throw err;
  }
  if (!password || String(password).length < 6) {
    const err = new Error('رمز عبور باید حداقل ۶ کاراکتر باشد.');
    err.code = 'WEAK_PASSWORD';
    throw err;
  }
  const now = new Date().toISOString();
  const info = d.prepare(
    `INSERT INTO users (username, password_hash, full_name, role, active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(username, hashPassword(password), full_name || username, role === 'admin' ? 'admin' : 'employee', active === false ? 0 : 1, now, now);
  return getUser(info.lastInsertRowid);
}

function updateUser(id, { full_name, role, active, password }) {
  const d = db();
  const u = getUser(id);
  if (!u) throw new Error('کاربر یافت نشد');
  const fields = [];
  const params = [];
  if (full_name !== undefined) { fields.push('full_name = ?'); params.push(full_name); }
  if (role !== undefined) { fields.push('role = ?'); params.push(role === 'admin' ? 'admin' : 'employee'); }
  if (active !== undefined) { fields.push('active = ?'); params.push(active ? 1 : 0); }
  if (password) {
    if (String(password).length < 6) throw new Error('رمز عبور باید حداقل ۶ کاراکتر باشد.');
    fields.push('password_hash = ?');
    params.push(hashPassword(password));
  }
  if (fields.length) {
    fields.push('updated_at = ?');
    params.push(new Date().toISOString());
    params.push(id);
    d.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`).run(...params);
  }
  return getUser(id);
}

function deleteUser(id) {
  const d = db();
  const u = getUser(id);
  if (!u) throw new Error('کاربر یافت نشد');
  d.prepare('DELETE FROM users WHERE id = ?').run(id);
  return { deleted: id };
}

module.exports = { listUsers, getUser, getByUsername, authenticate, createUser, updateUser, deleteUser, signToken };
