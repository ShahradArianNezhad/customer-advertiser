'use strict';

const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const reqAuth = require('../middleware/auth').requireAuth;
const reqAdmin = require('../middleware/auth').requireAdmin;
const { asyncHandler } = require('../middleware/http');
const backup = require('../services/backup');
const audit = require('../services/audit');

const router = express.Router();
router.use(reqAuth, reqAdmin);

const uploadDir = path.join(path.dirname(require('../db/database').getDbPath()), 'backups', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    cb(null, `upload-${stamp}-${file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 200 * 1024 * 1024 } });

router.get('/', asyncHandler(async (req, res) => {
  res.json(backup.listBackups());
})) ;

router.post('/', asyncHandler(async (req, res) => {
  const info = backup.createBackup({ note: (req.body && req.body.note) || 'پشتیبان دستی', createdBy: req.user.id });
  audit.logAudit({ user: req.user, action: 'create_backup', entity: 'backup', entityId: info.id, ip: req.ip });
  res.status(201).json(info);
})) ;

router.get('/:id/download', asyncHandler(async (req, res) => {
  const b = backup.getBackup(parseInt(req.params.id, 10));
  if (!b || !fs.existsSync(b.path)) return res.status(404).json({ error: 'فایل پشتیبان یافت نشد' });
  res.download(b.path, b.filename);
})) ;

router.post('/upload', upload.single('file'), asyncHandler(async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'فایلی بارگذاری نشده است.' });
  const db = require('../db/database').getDb();
  const info = db.prepare(
    'INSERT INTO backups (filename, path, size, created_at, created_by, note) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(req.file.filename, req.file.path, req.file.size, new Date().toISOString(), req.user.id, 'فایل پشتیبان بارگذاری‌شده');
  audit.logAudit({ user: req.user, action: 'upload_backup', entity: 'backup', entityId: info.lastInsertRowid, ip: req.ip });
  res.status(201).json({ id: info.lastInsertRowid, filename: req.file.filename, path: req.file.path });
})) ;

router.post('/:id/restore', asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const b = backup.getBackup(id);
  if (!b || !fs.existsSync(b.path)) return res.status(404).json({ error: 'پشتیبان یافت نشد' });
  backup.restoreFromFile(b.path);
  audit.logAudit({ user: req.user, action: 'restore_backup', entity: 'backup', entityId: id, ip: req.ip });
  res.json({ ok: true, restoredFrom: b.filename });
})) ;

module.exports = router;
