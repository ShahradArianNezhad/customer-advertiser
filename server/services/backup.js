'use strict';

const fs = require('fs');
const path = require('path');
const db = require('../db/database');

// Create a timestamped copy of the live SQLite database file.
// Returns metadata about the backup (also recorded in the `backups` table).
function createBackup({ note, createdBy } = {}) {
  const dbPath = db.getDbPath();
  const dir = path.join(path.dirname(dbPath), 'backups');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  // Checkpoint the WAL so all committed data is in the main .db file before copying.
  try { db.getDb().db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); } catch (e) { /* ignore */ }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `clinic-backup-${stamp}.db`;
  const dest = path.join(dir, filename);
  // Copy the main db file (now fully checkpointed) plus companions for safety.
  fs.copyFileSync(dbPath, dest);
  for (const ext of ['-wal', '-shm']) {
    const src = dbPath + ext;
    if (fs.existsSync(src)) {
      try { fs.copyFileSync(src, dest + ext); } catch (e) { /* ignore */ }
    }
  }
  const size = fs.statSync(dest).size;
  const info = db.getDb().prepare(
    `INSERT INTO backups (filename, path, size, created_at, created_by, note)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(filename, dest, size, new Date().toISOString(), createdBy || null, note || '');
  return { id: info.lastInsertRowid, filename, path: dest, size };
}

function listBackups() {
  return db.getDb().prepare('SELECT * FROM backups ORDER BY created_at DESC').all();
}

function getBackup(id) {
  return db.getDb().prepare('SELECT * FROM backups WHERE id = ?').get(id);
}

function backupPath(id) {
  const b = getBackup(id);
  if (!b) return null;
  if (!fs.existsSync(b.path)) return null;
  return b.path;
}

// Restore the live database from a backup file. The connection is closed
// FIRST (so cached pages aren't written back over the restored file), stale
// WAL/SHM companions are removed, the live file is replaced, and reopened.
function restoreFromFile(filePath) {
  if (!fs.existsSync(filePath)) throw new Error('Backup file not found: ' + filePath);
  const livePath = db.getDbPath();
  // Safety copy of current state before overwriting.
  const safety = livePath + '.pre-restore-' + Date.now();
  try { fs.copyFileSync(livePath, safety); } catch (e) { /* ignore */ }
  // Close the live connection before touching files, otherwise SQLite may flush
  // its in-memory page cache back onto the file we are about to overwrite.
  db.closeConnection();
  // Remove WAL/SHM companions so stale committed-but-uncheckpointed data in the
  // old WAL is not replayed after the main file is replaced.
  for (const ext of ['-wal', '-shm']) {
    try { fs.unlinkSync(livePath + ext); } catch (e) { /* ignore */ }
  }
  fs.copyFileSync(filePath, livePath);
  db.closeAndReopen(livePath);
  return true;
}

function restoreFromId(id) {
  const p = backupPath(id);
  if (!p) throw new Error('Backup not found');
  return restoreFromFile(p);
}

module.exports = { createBackup, listBackups, getBackup, backupPath, restoreFromFile, restoreFromId };
