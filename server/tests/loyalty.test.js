'use strict';

const { test, before, after, beforeEach } = require('./helpers');
const { startApp, stopApp, resetAllData } = require('./helpers');
const customers = require('../services/customers');
const loyalty = require('../services/loyalty');
const settings = require('../services/settings');

let ctx;

before(async () => { ctx = await startApp(); });
after(async () => { await stopApp(ctx); });
beforeEach(() => { resetAllData(); });

test('earns loyalty points from spending using configurable rate', () => {
  settings.set('loyalty_unit_toman', '100000');
  settings.set('loyalty_points_per_unit', '1');
  const c = customers.createCustomer({ full_name: 'Points', phone: '09120000020' });
  customers.addTreatment(c.id, { name: 'T', amount_paid: 250000 }); // 250000/100000 floored = 2
  const bal = loyalty.getBalance(null, c.id);
  if (bal !== 2) throw new Error('expected 2 points, got ' + bal);
});

test('reconfiguring the rate changes future earnings, not history consistency', () => {
  settings.set('loyalty_unit_toman', '50000');
  settings.set('loyalty_points_per_unit', '1');
  const c = customers.createCustomer({ full_name: 'Rate', phone: '09120000021' });
  customers.addTreatment(c.id, { name: 'T', amount_paid: 250000 }); // 250000/50000 = 5
  const bal = loyalty.getBalance(null, c.id);
  if (bal !== 5) throw new Error('expected 5 points, got ' + bal);
});

test('manual point adjustments add and deduct', () => {
  const c = customers.createCustomer({ full_name: 'Manual', phone: '09120000022' });
  customers.addTreatment(c.id, { name: 'T', amount_paid: 100000 });
  let res = customers.adjustPoints(c.id, { type: 'add', amount: 10, reason: 'Promo' });
  if (res.balance !== 11) throw new Error('add failed: ' + res.balance);
  res = customers.adjustPoints(c.id, { type: 'deduct', amount: 3, reason: 'Correction' });
  if (res.balance !== 8) throw new Error('deduct failed: ' + res.balance);
});

test('tier qualification based on lifetime spending', () => {
  settings.set('loyalty_unit_toman', '1000000');
  settings.set('loyalty_points_per_unit', '1');
  const c = customers.createCustomer({ full_name: 'Tier', phone: '09120000023' });
  // Two treatments of 3,000,000 => 6,000,000 total => Silver (5,000,000)
  customers.addTreatment(c.id, { name: 'A', amount_paid: 3000000 });
  customers.addTreatment(c.id, { name: 'B', amount_paid: 3000000 });
  const stats = require('../services/analytics').getCustomerStats(c.id);
  if (stats.tier !== 'Silver') throw new Error('expected Silver, got ' + stats.tier);
});

test('refund reduces spending and loyalty points consistently', () => {
  settings.set('loyalty_unit_toman', '100000');
  settings.set('loyalty_points_per_unit', '1');
  const c = customers.createCustomer({ full_name: 'Refund', phone: '09120000024' });
  const t = customers.addTreatment(c.id, { name: 'T', amount_paid: 500000 }); // 5 points
  let bal = loyalty.getBalance(null, c.id);
  if (bal !== 5) throw new Error('expected 5 before refund, got ' + bal);
  // Refund the full treatment amount.
  const payment = require('../services/customers').getPayments(c.id)[0];
  customers.refundPayment(payment.id, { amount: 500000, reason: 'Customer complaint' });
  const detail = customers.getCustomerDetail(c.id);
  if (detail.stats.totalSpent !== 0) throw new Error('spend not refunded: ' + detail.stats.totalSpent);
  if (detail.stats.balance !== 0) throw new Error('points not refunded: ' + detail.stats.balance);
});

test('loyalty transactions never go out of sync after multiple edits', () => {
  settings.set('loyalty_unit_toman', '100000');
  settings.set('loyalty_points_per_unit', '1');
  const c = customers.createCustomer({ full_name: 'Sync', phone: '09120000025' });
  const t = customers.addTreatment(c.id, { name: 'T', amount_paid: 300000 }); // 3 points
  customers.updateTreatment(t.id, { amount_paid: 900000 }); // now 9 points
  customers.updateTreatment(t.id, { amount_paid: 0 }); // 0 points, payment removed
  const bal = loyalty.getBalance(null, c.id);
  if (bal !== 0) throw new Error('balance drift: ' + bal);
});

test('point expiration policy excludes expired transactions', () => {
  settings.set('loyalty_unit_toman', '100000');
  settings.set('loyalty_points_per_unit', '1');
  settings.set('point_expiration_days', '0'); // disabled first
  const c = customers.createCustomer({ full_name: 'Expire', phone: '09120000026' });
  customers.addTreatment(c.id, { name: 'T', amount_paid: 500000 }); // 5 points
  if (loyalty.getBalance(null, c.id) !== 5) throw new Error('expected 5 before expiration');
  settings.set('point_expiration_days', '1');
  loyalty.applyExpiration();
  // Force the transaction to be older than 1 day.
  const d = require('../db/database').getDb();
  d.prepare("UPDATE loyalty_transactions SET created_at = datetime('now', '-10 days') WHERE customer_id = ?").run(c.id);
  loyalty.applyExpiration();
  if (loyalty.getBalance(null, c.id) !== 0) throw new Error('expired points still counted: ' + loyalty.getBalance(null, c.id));
});
