'use strict';

const { test, before, after, beforeEach } = require('./helpers');
const { startApp, stopApp, resetAllData } = require('./helpers');
const customers = require('../services/customers');
const backup = require('../services/backup');
const fs = require('fs');

let ctx;

before(async () => { ctx = await startApp(); });
after(async () => { await stopApp(ctx); });
beforeEach(() => { resetAllData(); });

test('can create and list database backups', () => {
  const info = backup.createBackup({ note: 'unit test backup' });
  if (!fs.existsSync(info.path)) throw new Error('backup file not written');
  const list = backup.listBackups();
  if (!list.some((b) => b.id === info.id)) throw new Error('backup not listed');
});

test('restore from backup reverts data changes', () => {
  const c = customers.createCustomer({ full_name: 'Before Restore', phone: '09120000050' });
  const beforeId = c.id;
  const info = backup.createBackup({ note: 'before change' });

  // Mutate: add a customer that should disappear after restore.
  const added = customers.createCustomer({ full_name: 'After Backup', phone: '09120000051' });

  backup.restoreFromFile(info.path);

  if (customers.getCustomer(beforeId) == null) throw new Error('original customer missing after restore');
  if (customers.getCustomer(added.id) != null) throw new Error('post-backup customer survived restore');
});

test('restoreFromId restores a previously listed backup', () => {
  const c = customers.createCustomer({ full_name: 'RestoreId', phone: '09120000052' });
  const info = backup.createBackup({ note: 'by id' });
  const added = customers.createCustomer({ full_name: 'Extra', phone: '09120000053' });
  backup.restoreFromId(info.id);
  if (customers.getCustomer(added.id) != null) throw new Error('data not reverted by id restore');
});
