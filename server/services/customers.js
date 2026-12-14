'use strict';

const db = require('../db/database').getDb;
const loyalty = require('./loyalty');
const analytics = require('./analytics');
const settings = require('./settings');

const CATEGORIES_DEFAULT = ['عمومی', 'زیبایی پوست', 'لیزر', 'تزریقی', 'جراحی', 'پوست', 'بدن', 'دندان', 'سایر'];

function findByPhone(phone) {
  return db().prepare('SELECT * FROM customers WHERE phone = ?').get(phone);
}

function getCustomer(id) {
  return db().prepare('SELECT * FROM customers WHERE id = ?').get(id);
}

// Create a customer. Enforces unique phone number (duplicate prevention).
function createCustomer(data) {
  const d = db();
  const existing = findByPhone(data.phone);
  if (existing) {
    const err = new Error('مشتری‌ای با این شماره تلفن قبلاً ثبت شده است.');
    err.code = 'DUPLICATE_PHONE';
    throw err;
  }
  const now = new Date().toISOString();
  const regDate = data.registration_date || now.slice(0, 10);
  const info = d.prepare(
    `INSERT INTO customers
       (full_name, phone, email, date_of_birth, registration_date, notes, status, consent_sms, opt_out, created_at, updated_at, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    data.full_name,
    data.phone,
    data.email || null,
    data.date_of_birth || null,
    regDate,
    data.notes || '',
    data.status || 'active',
    data.consent_sms === false || data.consent_sms === 0 ? 0 : 1,
    data.opt_out ? 1 : 0,
    now, now, data.createdBy || null
  );
  return getCustomer(info.lastInsertRowid);
}

function updateCustomer(id, data) {
  const d = db();
  const c = getCustomer(id);
  if (!c) throw new Error('مشتری یافت نشد');
  if (data.phone && data.phone !== c.phone) {
    const clash = findByPhone(data.phone);
    if (clash && clash.id !== id) {
      const err = new Error('مشتری دیگری با این شماره تلفن قبلاً ثبت شده است.');
      err.code = 'DUPLICATE_PHONE';
      throw err;
    }
  }
  const fields = [];
  const params = [];
  const map = {
    full_name: 'full_name', phone: 'phone', email: 'email', date_of_birth: 'date_of_birth',
    registration_date: 'registration_date', notes: 'notes', status: 'status'
  };
  for (const [k, col] of Object.entries(map)) {
    if (data[k] !== undefined) {
      fields.push(`${col} = ?`);
      // Optional fields are stored as NULL when cleared/omitted.
      const optional = k === 'email' || k === 'date_of_birth';
      params.push(optional ? (data[k] || null) : data[k]);
    }
  }
  if (data.consent_sms !== undefined) { fields.push('consent_sms = ?'); params.push(data.consent_sms ? 1 : 0); }
  if (data.opt_out !== undefined) { fields.push('opt_out = ?'); params.push(data.opt_out ? 1 : 0); }
  if (fields.length) {
    fields.push('updated_at = ?');
    params.push(new Date().toISOString());
    params.push(id);
    d.prepare(`UPDATE customers SET ${fields.join(', ')} WHERE id = ?`).run(...params);
  }
  return getCustomer(id);
}

function deleteCustomer(id) {
  const d = db();
  const c = getCustomer(id);
  if (!c) throw new Error('مشتری یافت نشد');
  // Cascading deletes handle treatments/payments/loyalty via foreign keys.
  d.prepare('DELETE FROM customers WHERE id = ?').run(id);
  return { deleted: id };
}

// ---- Treatments & payments ------------------------------------------------

function getTreatments(customerId) {
  return db().prepare(
    `SELECT t.*,
       EXISTS(SELECT 1 FROM treatment_photos WHERE treatment_id=t.id AND slot='before') AS before_photo,
       EXISTS(SELECT 1 FROM treatment_photos WHERE treatment_id=t.id AND slot='after') AS after_photo
     FROM treatments t WHERE customer_id = ? ORDER BY date_performed DESC, id DESC`
  ).all(customerId);
}

function getPayments(customerId) {
  return db().prepare(
    'SELECT * FROM payments WHERE customer_id = ? ORDER BY created_at DESC, id DESC'
  ).all(customerId);
}

// Add a treatment and (if priced) its linked payment, then recompute loyalty.
function addTreatment(customerId, data) {
  const d = db();
  const customer = getCustomer(customerId);
  if (!customer) throw new Error('مشتری یافت نشد');
  const amount = Math.max(0, Number(data.amount_paid) || 0);
  const now = new Date().toISOString();
  const datePerformed = data.date_performed || now.slice(0, 10);

  const txn = d.transaction(() => {
    const info = d.prepare(
      `INSERT INTO treatments
         (customer_id, name, category, date_performed, amount_paid, notes, specialist, created_at, created_by, payment_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`
    ).run(
      customerId, data.name, data.category || 'General',
      datePerformed, amount, data.notes || '', data.specialist || null, now, data.createdBy || null
    );
    const treatmentId = info.lastInsertRowid;

    if (amount > 0) {
      const pinfo = d.prepare(
        `INSERT INTO payments (customer_id, treatment_id, amount, type, method, description, created_at, created_by)
         VALUES (?, ?, ?, 'payment', ?, ?, ?, ?)`
      ).run(customerId, treatmentId, amount, data.method || 'cash', data.description || `درمان: ${data.name}`, now, data.createdBy || null);
      d.prepare('UPDATE treatments SET payment_id = ? WHERE id = ?').run(pinfo.lastInsertRowid, treatmentId);
    }
    loyalty.recomputeEarned(d, customerId);
    return treatmentId;
  });
  const treatmentId = txn();
  return d.prepare('SELECT * FROM treatments WHERE id = ?').get(treatmentId);
}

function updateTreatment(treatmentId, data) {
  const d = db();
  const t = d.prepare('SELECT * FROM treatments WHERE id = ?').get(treatmentId);
  if (!t) throw new Error('درمان یافت نشد');
  const now = new Date().toISOString();
  const newAmount = data.amount_paid !== undefined ? Math.max(0, Number(data.amount_paid) || 0) : t.amount_paid;

  const txn = d.transaction(() => {
    d.prepare(
      `UPDATE treatments SET name = ?, category = ?, date_performed = ?, amount_paid = ?, notes = ?, specialist = ?, updated_at = ? WHERE id = ?`
    ).run(
      data.name || t.name, data.category || t.category,
      data.date_performed || t.date_performed, newAmount,
      data.notes !== undefined ? data.notes : t.notes,
      data.specialist !== undefined ? data.specialist : t.specialist,
      now, treatmentId
    );

    // Keep the linked payment (if any) in sync with the treatment price so
    // spending is never duplicated or lost.
    if (t.payment_id) {
      if (newAmount > 0) {
        d.prepare('UPDATE payments SET amount = ?, method = ?, description = ? WHERE id = ?').run(
          newAmount, data.method || 'cash', data.description || `درمان: ${data.name || t.name}`, t.payment_id
        );
      } else {
        d.prepare('DELETE FROM payments WHERE id = ?').run(t.payment_id);
        d.prepare('UPDATE treatments SET payment_id = NULL WHERE id = ?').run(treatmentId);
      }
    } else if (newAmount > 0) {
      const pinfo = d.prepare(
        `INSERT INTO payments (customer_id, treatment_id, amount, type, method, description, created_at, created_by)
         VALUES (?, ?, ?, 'payment', ?, ?, ?, ?)`
      ).run(t.customer_id, treatmentId, newAmount, data.method || 'cash', data.description || `درمان: ${data.name || t.name}`, now, data.createdBy || null);
      d.prepare('UPDATE treatments SET payment_id = ? WHERE id = ?').run(pinfo.lastInsertRowid, treatmentId);
    }
    loyalty.recomputeEarned(d, t.customer_id);
  });
  txn();
  return d.prepare('SELECT * FROM treatments WHERE id = ?').get(treatmentId);
}

function deleteTreatment(treatmentId) {
  const d = db();
  const t = d.prepare('SELECT * FROM treatments WHERE id = ?').get(treatmentId);
  if (!t) throw new Error('درمان یافت نشد');
  const txn = d.transaction(() => {
    if (t.payment_id) d.prepare('DELETE FROM payments WHERE id = ?').run(t.payment_id);
    d.prepare('DELETE FROM treatments WHERE id = ?').run(treatmentId);
    loyalty.recomputeEarned(d, t.customer_id);
  });
  txn();
  return { deleted: treatmentId };
}

// Record a standalone payment (deposit, top-up, etc.). Does not create a treatment.
function recordPayment(data) {
  const d = db();
  const customer = getCustomer(data.customer_id);
  if (!customer) throw new Error('مشتری یافت نشد');
  const amount = Math.max(0, Number(data.amount) || 0);
  const now = new Date().toISOString();
  const type = data.type === 'refund' ? 'refund' : 'payment';
  const info = d.prepare(
    `INSERT INTO payments (customer_id, treatment_id, amount, type, method, description, created_at, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    data.customer_id, data.treatment_id || null, amount, type,
    data.method || 'cash', data.description || '', now, data.createdBy || null
  );
  const paymentId = info.lastInsertRowid;
  const txn = d.transaction(() => {
    if (type === 'refund') {
      // Deduct loyalty points equivalent to the refund amount (persists across recompute).
      const cfg = settings.getLoyaltyConfig();
      const deduct = -loyalty.pointsForAmount(amount, cfg);
      if (deduct !== 0) {
        d.prepare(
          `INSERT INTO loyalty_transactions (customer_id, type, amount, reason, reference, payment_id, created_at, created_by, balance_after)
           VALUES (?, 'deduct', ?, 'بازپرداخت', 'refund', ?, ?, NULL, 0)`
        ).run(data.customer_id, deduct, paymentId, now);
      }
    }
    loyalty.recomputeEarned(d, data.customer_id);
  });
  txn();
  return d.prepare('SELECT * FROM payments WHERE id = ?').get(paymentId);
}

// Refund an existing payment by creating a refund record and adjusting loyalty.
function refundPayment(paymentId, { amount, reason, createdBy } = {}) {
  const d = db();
  const p = d.prepare('SELECT * FROM payments WHERE id = ?').get(paymentId);
  if (!p) throw new Error('پرداخت یافت نشد');
  if (p.type === 'refund') throw new Error('این پرداخت قبلاً بازپرداخت شده است.');
  const refundAmount = Math.min(Math.abs(Number(amount) || p.amount), Math.abs(p.amount));
  const now = new Date().toISOString();
  const info = d.prepare(
    `INSERT INTO payments (customer_id, treatment_id, amount, type, method, description, created_at, created_by)
     VALUES (?, ?, ?, 'refund', ?, ?, ?, ?)`
  ).run(p.customer_id, p.treatment_id, refundAmount, p.method, reason || 'بازپرداخت', now, createdBy || null);
  const rid = info.lastInsertRowid;
  const txn = d.transaction(() => {
    const cfg = settings.getLoyaltyConfig();
    const deduct = -loyalty.pointsForAmount(refundAmount, cfg);
    if (deduct !== 0) {
      d.prepare(
        `INSERT INTO loyalty_transactions (customer_id, type, amount, reason, reference, payment_id, created_at, created_by, balance_after)
         VALUES (?, 'deduct', ?, ?, 'refund', ?, ?, NULL, 0)`
      ).run(p.customer_id, deduct, reason || 'بازپرداخت', rid, now);
    }
    loyalty.recomputeEarned(d, p.customer_id);
  });
  txn();
  return { refund: d.prepare('SELECT * FROM payments WHERE id = ?').get(rid), original: p };
}

function adjustPoints(customerId, { type, amount, reason, createdBy }) {
  const customer = getCustomer(customerId);
  if (!customer) throw new Error('مشتری یافت نشد');
  const balance = loyalty.manualAdjustment(db(), customerId, { type, amount, reason, createdBy });
  return { balance, customer_id: customerId };
}

// Award birthday points to any customer whose birthday is today (once per year).
function awardBirthdaysForToday() {
  const d = db();
  const today = new Date();
  const md = `${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const customers = d.prepare(
    `SELECT * FROM customers WHERE date_of_birth IS NOT NULL AND substr(date_of_birth,6,5) = ?`
  ).all(md);
  const cfg = settings.getLoyaltyConfig();
  const results = [];
  for (const c of customers) {
    const bal = loyalty.awardBirthday(d, c.id, today.getFullYear(), cfg);
    results.push({ customer_id: c.id, name: c.full_name, balance: bal });
  }
  return results;
}

// Full profile used by the customer detail view.
function getCustomerDetail(id) {
  const d = db();
  const customer = getCustomer(id);
  if (!customer) return null;
  const stats = analytics.getCustomerStats(id);
  const treatments = getTreatments(id);
  const payments = getPayments(id);
  const loyaltySummary = loyalty.getLoyaltySummary(id);
  const campaigns = d.prepare(
    `SELECT c.* FROM campaigns c
     JOIN campaign_recipients r ON r.campaign_id = c.id
     WHERE r.customer_id = ? GROUP BY c.id ORDER BY c.created_at DESC`
  ).all(id);
  return { customer, stats, treatments, payments, loyalty: loyaltySummary, campaigns };
}

module.exports = {
  CATEGORIES_DEFAULT,
  findByPhone,
  getCustomer,
  getCustomerDetail,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  getTreatments,
  getPayments,
  addTreatment,
  updateTreatment,
  deleteTreatment,
  recordPayment,
  refundPayment,
  adjustPoints,
  awardBirthdaysForToday
};
