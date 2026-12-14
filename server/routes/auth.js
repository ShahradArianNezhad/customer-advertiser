'use strict';

const express = require('express');
const zod = require('zod');
const auth = require('../middleware/auth');
const { asyncHandler, errorHandler } = require('../middleware/http');
const users = require('../services/users');
const audit = require('../services/audit');

const router = express.Router();

const loginSchema = zod.object({
  username: zod.string().min(1),
  password: zod.string().min(1)
});

router.post('/login', asyncHandler(async (req, res) => {
  const parsed = loginSchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: 'نام کاربری و رمز عبور الزامی هستند.' });
  const { username, password } = parsed.data;
  const user = users.authenticate(username, password);
  if (!user) return res.status(401).json({ error: 'نام کاربری یا رمز عبور اشتباه است.' });
  const token = users.signToken(user);
  res.cookie('token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 12 * 60 * 60 * 1000
  });
  audit.logAudit({ user, action: 'login', entity: 'user', entityId: user.id, ip: req.ip });
  res.json({ user: { id: user.id, username: user.username, full_name: user.full_name, role: user.role } });
})) ;

router.post('/logout', auth.requireAuth, asyncHandler(async (req, res) => {
  audit.logAudit({ user: req.user, action: 'logout', entity: 'user', entityId: req.user.id, ip: req.ip });
  // Revoke the current token server-side so it cannot be reused.
  const payload = require('../lib/auth').verifyToken(require('../middleware/auth').getTokenFromRequest(req));
  if (payload) auth.revokeToken(payload);
  res.clearCookie('token');
  res.json({ ok: true });
})) ;

router.get('/me', auth.requireAuth, asyncHandler(async (req, res) => {
  res.json({ user: req.user });
})) ;

const changeSchema = zod.object({
  current: zod.string().min(1),
  next: zod.string().min(6)
});

router.post('/change-password', auth.requireAuth, asyncHandler(async (req, res) => {
  const parsed = changeSchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: 'رمز عبور فعلی و جدید (حداقل ۶ کاراکتر) الزامی است.' });
  const { current, next } = parsed.data;
  const u = users.getByUsername(req.user.username);
  if (!u || !require('../lib/auth').verifyPassword(current, u.password_hash)) {
    return res.status(400).json({ error: 'رمز عبور فعلی اشتباه است.' });
  }
  users.updateUser(u.id, { password: next });
  audit.logAudit({ user: req.user, action: 'change_password', entity: 'user', entityId: u.id, ip: req.ip });
  res.json({ ok: true });
})) ;

module.exports = router;
