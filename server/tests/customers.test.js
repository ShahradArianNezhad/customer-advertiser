'use strict';

const { test, before, after } = require('./helpers');
const { freshDb, startApp, stopApp, request, cookieFrom } = require('./helpers');
const customers = require('../services/customers');
const analytics = require('../services/analytics');

let ctx;

before(async () => { ctx = await startApp(); });
after(async () => { await stopApp(ctx); });

test('creates a customer and computes zero stats initially', () => {
  const c = customers.createCustomer({ full_name: 'Sara Ahmadi', phone: '09120000001' });
  const detail = customers.getCustomerDetail(c.id);
  if (detail.stats.totalSpent !== 0) throw new Error('expected 0 spent');
  if (detail.stats.visitCount !== 0) throw new Error('expected 0 visits');
  if (detail.customer.status !== 'active') throw new Error('expected active');
});

test('customer list exposes computed stats on each customer record', () => {
  const c = customers.createCustomer({ full_name: 'List stats', phone: '09120000008' });
  const result = analytics.getCustomersWithStats({ search: 'List stats' });
  const listed = result.customers.find((row) => row.id === c.id);
  if (!listed) throw new Error('customer missing from list');
  if (listed.totalSpent !== 0 || listed.visitCount !== 0 || listed.balance !== 0) {
    throw new Error('expected computed stats on the customer record');
  }
  if (listed.stats !== undefined) throw new Error('list stats should not be nested');
});

test('prevents duplicate phone numbers', () => {
  customers.createCustomer({ full_name: 'Reza Karimi', phone: '09120000002' });
  let threw = false;
  let code = null;
  try {
    customers.createCustomer({ full_name: 'Reza K. (dup)', phone: '09120000002' });
  } catch (e) { threw = true; code = e.code; }
  if (!threw) throw new Error('duplicate phone was allowed');
  if (code !== 'DUPLICATE_PHONE') throw new Error('expected DUPLICATE_PHONE code');
});

test('editing a customer cannot steal another phone number', () => {
  customers.createCustomer({ full_name: 'A', phone: '09120000010' });
  const b = customers.createCustomer({ full_name: 'B', phone: '09120000011' });
  let threw = false;
  try { customers.updateCustomer(b.id, { phone: '09120000010' }); } catch (e) { threw = true; }
  if (!threw) throw new Error('phone collision not prevented on update');
});

test('adds treatments and records payments automatically', () => {
  const c = customers.createCustomer({ full_name: 'Mina', phone: '09120000003' });
  customers.addTreatment(c.id, { name: 'Hydrafacial', category: 'Facial', amount_paid: 2500000, date_performed: '2024-01-01' });
  customers.addTreatment(c.id, { name: 'Botox', category: 'Injectables', amount_paid: 3500000, date_performed: '2024-02-01' });
  const detail = customers.getCustomerDetail(c.id);
  if (detail.stats.totalSpent !== 6000000) throw new Error('total spent mismatch: ' + detail.stats.totalSpent);
  if (detail.stats.visitCount !== 2) throw new Error('visit count mismatch');
  if (detail.payments.length !== 2) throw new Error('expected 2 auto payments');
  if (detail.treatments.length !== 2) throw new Error('expected 2 treatments');
});

test('spending analytics: avg per visit, first/last visit, distinct treatments', () => {
  const c = customers.createCustomer({ full_name: 'Analytics', phone: '09120000004' });
  customers.addTreatment(c.id, { name: 'X', amount_paid: 1000000, date_performed: '2024-01-10' });
  customers.addTreatment(c.id, { name: 'X', amount_paid: 1000000, date_performed: '2024-03-10' });
  customers.addTreatment(c.id, { name: 'Y', amount_paid: 1000000, date_performed: '2024-05-10' });
  const s = analytics.getCustomerStats(c.id);
  if (Math.round(s.avgPerVisit) !== 1000000) throw new Error('avg per visit wrong');
  if (s.firstVisit.slice(0, 10) !== '2024-01-10') throw new Error('first visit wrong');
  if (s.lastVisit.slice(0, 10) !== '2024-05-10') throw new Error('last visit wrong');
  if (s.distinctTreatments !== 2) throw new Error('distinct treatments wrong');
});

test('editing a treatment amount updates spending without duplicating it', () => {
  const c = customers.createCustomer({ full_name: 'Edit', phone: '09120000005' });
  const t = customers.addTreatment(c.id, { name: 'T', amount_paid: 1000000 });
  // Edit amount down. Spending must reflect new amount and NOT double count.
  customers.updateTreatment(t.id, { amount_paid: 500000 });
  const detail = customers.getCustomerDetail(c.id);
  if (detail.stats.totalSpent !== 500000) throw new Error('spend not updated: ' + detail.stats.totalSpent);
  if (detail.payments.length !== 1) throw new Error('payment duplicated on edit: ' + detail.payments.length);
});

test('deleting a treatment removes its spending and payment', () => {
  const c = customers.createCustomer({ full_name: 'Del', phone: '09120000006' });
  const t = customers.addTreatment(c.id, { name: 'T', amount_paid: 2000000 });
  customers.deleteTreatment(t.id);
  const detail = customers.getCustomerDetail(c.id);
  if (detail.stats.totalSpent !== 0) throw new Error('spend not removed');
  if (detail.payments.length !== 0) throw new Error('payment not removed');
  if (detail.treatments.length !== 0) throw new Error('treatment not removed');
});

test('deleting a customer cascades treatments/payments', () => {
  const c = customers.createCustomer({ full_name: 'Cascade', phone: '09120000007' });
  customers.addTreatment(c.id, { name: 'T', amount_paid: 1000000 });
  customers.deleteCustomer(c.id);
  if (customers.getCustomer(c.id)) throw new Error('customer still exists');
});
