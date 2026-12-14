'use strict';

const { test, before, after } = require('./helpers');
const { startApp, stopApp, request, cookieFrom } = require('./helpers');
const customers = require('../services/customers');

let ctx;
let adminCookie;

before(async () => { ctx = await startApp(); });
after(async () => { await stopApp(ctx); });

test('login fails with wrong credentials', async () => {
  const res = await request(ctx.base, 'POST', '/api/auth/login', { body: { username: 'nahid', password: 'wrong' } });
  if (res.status !== 401) throw new Error('expected 401, got ' + res.status);
});

test('admin can log in and fetch own profile', async () => {
  const res = await request(ctx.base, 'POST', '/api/auth/login', { body: { username: 'nahid', password: 'nahid123' } });
  if (res.status !== 200) throw new Error('login failed: ' + res.status);
  if (res.data.user.role !== 'admin') throw new Error('wrong role');
  adminCookie = cookieFrom(res.setCookie);
  const me = await request(ctx.base, 'GET', '/api/auth/me', { cookies: adminCookie });
  if (me.status !== 200 || me.data.user.username !== 'nahid') throw new Error('me failed');
});

test('protected routes reject unauthenticated requests', async () => {
  const res = await request(ctx.base, 'GET', '/api/customers');
  if (res.status !== 401) throw new Error('expected 401, got ' + res.status);
});

test('admin-only routes reject employees with 403', async () => {
  // Create an employee using the admin session.
  const create = await request(ctx.base, 'POST', '/api/users', {
    cookies: adminCookie,
    body: { username: 'emp1', password: 'employee123', full_name: 'Employee One', role: 'employee' }
  });
  if (create.status !== 201) throw new Error('employee creation failed: ' + create.status);
  const login = await request(ctx.base, 'POST', '/api/auth/login', { body: { username: 'emp1', password: 'employee123' } });
  const empCookie = cookieFrom(login.setCookie);
  const forbidden = await request(ctx.base, 'GET', '/api/users', { cookies: empCookie });
  if (forbidden.status !== 403) throw new Error('expected 403 for employee, got ' + forbidden.status);
});

test('admin can create a user and admin-only data is visible to admin', async () => {
  const res = await request(ctx.base, 'GET', '/api/users', { cookies: adminCookie });
  if (res.status !== 200) throw new Error('admin cannot list users');
  if (!Array.isArray(res.data) || res.data.length < 2) throw new Error('expected users list');
});

test('settings endpoint never exposes SMS secrets', async () => {
  await request(ctx.base, 'PUT', '/api/settings', { cookies: adminCookie, body: { sms_api_key: 'super-secret-key-123' } });
  const res = await request(ctx.base, 'GET', '/api/settings', { cookies: adminCookie });
  if (res.data.sms_api_key && res.data.sms_api_key.includes('super-secret')) {
    throw new Error('SMS API key leaked to client');
  }
  if (res.data.sms_api_key !== '********') throw new Error('secret not masked');
});

test('logout clears the session', async () => {
  const res = await request(ctx.base, 'POST', '/api/auth/logout', { cookies: adminCookie });
  if (res.status !== 200) throw new Error('logout failed');
  const me = await request(ctx.base, 'GET', '/api/auth/me', { cookies: adminCookie });
  if (me.status === 200) throw new Error('session survived logout');
});
