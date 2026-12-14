'use strict';

const express = require('express');
const zod = require('zod');
const reqAuth = require('../middleware/auth').requireAuth;
const { asyncHandler } = require('../middleware/http');
const db = require('../db/database').getDb;
const audit = require('../services/audit');

const router = express.Router();
router.use(reqAuth);

const schema = zod.object({
  name: zod.string().min(1),
  content: zod.string().min(1)
});

router.get('/', asyncHandler(async (req, res) => {
  const rows = db().prepare('SELECT * FROM sms_templates ORDER BY created_at DESC').all();
  res.json(rows);
})) ;

router.post('/', asyncHandler(async (req, res) => {
  const parsed = schema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: 'Name and content are required.' });
  const info = db().prepare(
    'INSERT INTO sms_templates (name, content, created_at, created_by) VALUES (?, ?, ?, ?)'
  ).run(parsed.data.name, parsed.data.content, new Date().toISOString(), req.user.id);
  const row = db().prepare('SELECT * FROM sms_templates WHERE id = ?').get(info.lastInsertRowid);
  audit.logAudit({ user: req.user, action: 'create_template', entity: 'sms_template', entityId: row.id, ip: req.ip });
  res.status(201).json(row);
})) ;

router.put('/:id', asyncHandler(async (req, res) => {
  const parsed = schema.partial().safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: 'Invalid template.' });
  const id = parseInt(req.params.id, 10);
  const existing = db().prepare('SELECT * FROM sms_templates WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Template not found' });
  const fields = [];
  const params = [];
  if (parsed.data.name !== undefined) { fields.push('name = ?'); params.push(parsed.data.name); }
  if (parsed.data.content !== undefined) { fields.push('content = ?'); params.push(parsed.data.content); }
  if (fields.length) {
    params.push(id);
    db().prepare(`UPDATE sms_templates SET ${fields.join(', ')} WHERE id = ?`).run(...params);
  }
  audit.logAudit({ user: req.user, action: 'update_template', entity: 'sms_template', entityId: id, ip: req.ip });
  res.json(db().prepare('SELECT * FROM sms_templates WHERE id = ?').get(id));
})) ;

router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  db().prepare('DELETE FROM sms_templates WHERE id = ?').run(id);
  audit.logAudit({ user: req.user, action: 'delete_template', entity: 'sms_template', entityId: id, ip: req.ip });
  res.json({ ok: true });
})) ;

module.exports = router;
