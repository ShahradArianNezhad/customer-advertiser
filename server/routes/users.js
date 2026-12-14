'use strict';

const express = require('express');
const zod = require('zod');
const reqAuth = require('../middleware/auth').requireAuth;
const reqAdmin = require('../middleware/auth').requireAdmin;
const { asyncHandler } = require('../middleware/http');
const users = require('../services/users');
const audit = require('../services/audit');

const router = express.Router();
router.use(reqAuth);

router.get('/', reqAdmin, asyncHandler(async (req, res) => {
  res.json(users.listUsers());
})) ;

const createSchema = zod.object({
  username: zod.string().min(3),
  password: zod.string().min(6),
  full_name: zod.string().min(1),
  role: zod.enum(['admin', 'employee']).optional(),
  active: zod.boolean().optional()
});

router.post('/', reqAdmin, asyncHandler(async (req, res) => {
  const parsed = createSchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
  try {
    const u = users.createUser({ ...parsed.data }, req.user.id);
    audit.logAudit({ user: req.user, action: 'create_user', entity: 'user', entityId: u.id, ip: req.ip });
    res.status(201).json(u);
  } catch (e) {
    if (e.code === 'DUPLICATE_USER') return res.status(409).json({ error: e.message });
    if (e.code === 'WEAK_PASSWORD') return res.status(400).json({ error: e.message });
    throw e;
  }
})) ;

const updateSchema = zod.object({
  full_name: zod.string().min(1).optional(),
  role: zod.enum(['admin', 'employee']).optional(),
  active: zod.boolean().optional(),
  password: zod.string().min(6).optional()
});

router.put('/:id', reqAdmin, asyncHandler(async (req, res) => {
  const parsed = updateSchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
  const id = parseInt(req.params.id, 10);
  const u = users.updateUser(id, parsed.data);
  audit.logAudit({ user: req.user, action: 'update_user', entity: 'user', entityId: id, ip: req.ip });
  res.json(u);
})) ;

router.delete('/:id', reqAdmin, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (id === req.user.id) return res.status(400).json({ error: 'نمی‌توانید حساب خودتان را حذف کنید.' });
  users.deleteUser(id);
  audit.logAudit({ user: req.user, action: 'delete_user', entity: 'user', entityId: id, ip: req.ip });
  res.json({ ok: true });
})) ;

module.exports = router;
