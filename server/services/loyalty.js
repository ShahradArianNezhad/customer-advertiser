'use strict';

const db = require('../db/database').getDb;
const settings = require('./settings');

// Points earned from a Toman amount, based on the configured unit.
function pointsForAmount(amountToman, cfg) {
  const amt = Number(amountToman) || 0;
  const unit = Number(cfg.unitToman) || 1;
  const perUnit = Number(cfg.pointsPerUnit) || 0;
  if (amt <= 0 || perUnit <= 0) return 0;
  return Math.floor(amt / unit) * perUnit;
}

// Current available (non-expired) loyalty balance for a customer.
function getBalance(conn, customerId) {
  const d = conn || db();
  const rows = d.prepare(
    `SELECT amount, expires_at FROM loyalty_transactions WHERE customer_id = ?`
  ).all(customerId);
  let total = 0;
  const now = Date.now();
  for (const r of rows) {
    if (r.expires_at && new Date(r.expires_at).getTime() < now) continue;
    total += Number(r.amount) || 0;
  }
  return total;
}

// Recompute the running balance_after field for a customer and return the final
// available balance.
function recalcBalance(conn, customerId) {
  const d = conn || db();
  const rows = d.prepare(
    `SELECT id, amount, expires_at FROM loyalty_transactions
     WHERE customer_id = ? ORDER BY id ASC`
  ).all(customerId);
  const now = Date.now();
  const stmt = d.prepare('UPDATE loyalty_transactions SET balance_after = ? WHERE id = ?');
  // Recompute cumulative running balance strictly in order.
  let cumulative = 0;
  for (const r of rows) {
    if (r.expires_at && new Date(r.expires_at).getTime() < now) continue;
    cumulative += Number(r.amount) || 0;
    stmt.run(cumulative, r.id);
  }
  return cumulative;
}

// Full deterministic recompute of a customer's *earned* (payment-linked) and
// *milestone/visit bonus* points. Manual, birthday and expiration adjustments
// are preserved because they use different transaction types.
function recomputeEarned(conn, customerId) {
  const d = conn || db();
  const cfg = settings.getLoyaltyConfig();

  // Remove previously computed earn + bonus transactions (idempotent rebuild).
  d.prepare(
    `DELETE FROM loyalty_transactions WHERE customer_id = ? AND type IN ('earn','bonus')`
  ).run(customerId);

  const pays = d.prepare(
    `SELECT id, amount, type, created_at FROM payments WHERE customer_id = ?`
  ).all(customerId);

  let lifetime = 0;
  const earnRows = [];
  for (const p of pays) {
    if (p.type === 'payment') {
      lifetime += Number(p.amount) || 0;
      const pts = pointsForAmount(p.amount, cfg);
      if (pts > 0) earnRows.push([p.id, p.created_at, pts]);
    } else if (p.type === 'refund') {
      lifetime -= Math.abs(Number(p.amount) || 0);
    }
  }

  const insertEarn = d.prepare(
    `INSERT INTO loyalty_transactions
       (customer_id, type, amount, reason, reference, payment_id, created_at, created_by, balance_after)
     VALUES (?, 'earn', ?, 'Points from payment', 'payment', ?, ?, NULL, 0)`
  );
  for (const [pid, createdAt, pts] of earnRows) {
    insertEarn.run(customerId, pts, pid, createdAt);
  }

  // Bonus: spending milestones (awarded once per threshold reached).
  const bonusRules = Array.isArray(cfg.bonusRules) ? cfg.bonusRules : [];
  const bonusAt = new Date().toISOString();
  const insertBonus = d.prepare(
    `INSERT INTO loyalty_transactions
       (customer_id, type, amount, reason, reference, created_at, created_by, balance_after)
     VALUES (?, 'bonus', ?, ?, ?, ?, NULL, 0)`
  );
  for (const rule of bonusRules) {
    if (rule.type === 'spending_milestone' && lifetime >= Number(rule.threshold || 0)) {
      insertBonus.run(customerId, Number(rule.points || 0), rule.label || 'Milestone bonus', `milestone:${rule.threshold}`, bonusAt);
    }
  }

  // Bonus: repeat-visit milestone (awarded once when visit count crosses threshold).
  const rvb = cfg.repeatVisitBonus || {};
  if (rvb.enabled) {
    const visits = d.prepare('SELECT COUNT(*) AS c FROM treatments WHERE customer_id = ?').get(customerId).c;
    if (visits >= Number(rvb.after_visits || 0)) {
      insertBonus.run(customerId, Number(rvb.points || 0), 'Repeat visit bonus', 'repeat_visit', bonusAt);
    }
  }

  recalcBalance(d, customerId);
  return getBalance(d, customerId);
}

// Manual adjustment (add or deduct) with a reason. Persists independently.
function manualAdjustment(conn, customerId, { type, amount, reason, createdBy }) {
  const d = conn || db();
  const amt = Math.floor(Number(amount));
  if (isNaN(amt) || amt <= 0) throw new Error('Adjustment amount must be a positive number');
  const signed = type === 'deduct' ? -amt : amt;
  const txType = type === 'deduct' ? 'deduct' : 'manual_add';
  d.prepare(
    `INSERT INTO loyalty_transactions
       (customer_id, type, amount, reason, created_at, created_by, balance_after)
     VALUES (?, ?, ?, ?, ?, ?, 0)`
  ).run(customerId, txType, signed, reason || '', new Date().toISOString(), createdBy || null);
  return recalcBalance(d, customerId);
}

// Award birthday points once per calendar year.
function awardBirthday(conn, customerId, year, cfgOverride) {
  const d = conn || db();
  const cfg = cfgOverride || settings.getLoyaltyConfig();
  const pts = Number(cfg.birthdayPoints || 0);
  if (pts <= 0) return 0;
  const ref = `birthday:${year}`;
  const existing = d.prepare('SELECT id FROM loyalty_transactions WHERE customer_id = ? AND reference = ?').get(customerId, ref);
  if (existing) return 0;
  d.prepare(
    `INSERT INTO loyalty_transactions
       (customer_id, type, amount, reason, reference, created_at, created_by, balance_after)
     VALUES (?, 'birthday', ?, 'Birthday reward', ?, ?, NULL, 0)`
  ).run(customerId, pts, ref, new Date().toISOString());
  return recalcBalance(d, customerId);
}

// Apply point expiration policy based on current settings.
function applyExpiration(conn) {
  const d = conn || db();
  const cfg = settings.getLoyaltyConfig();
  const days = Number(cfg.pointExpirationDays || 0);
  const customers = d.prepare(`SELECT DISTINCT customer_id FROM loyalty_transactions WHERE type IN ('earn','bonus','birthday','manual_add')`).all();
  for (const { customer_id } of customers) {
    if (days > 0) {
      // Recompute expiration on every run so it always reflects the current policy.
      d.prepare(
        `UPDATE loyalty_transactions
         SET expires_at = datetime(created_at, ?)
         WHERE customer_id = ?
           AND type IN ('earn','bonus','birthday','manual_add')`
      ).run(`+${days} days`, customer_id);
    } else {
      d.prepare('UPDATE loyalty_transactions SET expires_at = NULL WHERE customer_id = ?').run(customer_id);
    }
    recalcBalance(d, customer_id);
  }
}

// Decide which loyalty tier a customer qualifies for.
function computeTierValue(stats, criteriaType) {
  switch (criteriaType) {
    case 'total_visits':
      return Number(stats.visitCount) || 0;
    case 'loyalty_points':
      return Number(stats.balance) || 0;
    case 'lifetime_spending':
    default:
      return Number(stats.totalSpent) || 0;
  }
}

function getTiers(conn) {
  const d = conn || db();
  return d.prepare('SELECT * FROM loyalty_tiers WHERE active = 1 ORDER BY "order" ASC, criteria_value ASC').all();
}

// Replace the loyalty tier configuration. Each tier: {id?, name, order, criteria_type, criteria_value, color, is_default}.
function saveTiers(tiers) {
  const d = db();
  const txn = d.transaction((list) => {
    // Deactivate all existing then re-insert provided tiers (preserving ids when given).
    d.prepare('UPDATE loyalty_tiers SET active = 0').run();
    const upsert = d.prepare(
      `INSERT INTO loyalty_tiers (id, name, "order", criteria_type, criteria_value, color, is_default, active)
       VALUES (@id, @name, @order, @criteria_type, @criteria_value, @color, @is_default, 1)
       ON CONFLICT(id) DO UPDATE SET name=excluded.name, "order"=excluded."order",
         criteria_type=excluded.criteria_type, criteria_value=excluded.criteria_value,
         color=excluded.color, is_default=excluded.is_default, active=1`
    );
    let order = 0;
    for (const t of list) {
      upsert.run({
        id: t.id || null,
        name: String(t.name),
        order: t.order != null ? t.order : order++,
        criteria_type: t.criteria_type || 'lifetime_spending',
        criteria_value: Number(t.criteria_value) || 0,
        color: t.color || '#d6b8a5',
        is_default: t.is_default ? 1 : 0
      });
    }
  });
  txn(tiers);
  return getTiers();
}

function getTierForCustomer(stats, tiers) {
  const list = tiers && tiers.length ? tiers : getTiers();
  let current = null;
  let next = null;
  // Evaluate from highest to lowest; pick the highest tier the customer meets.
  const sorted = [...list].sort((a, b) => Number(b.criteria_value) - Number(a.criteria_value));
  for (const t of sorted) {
    const value = computeTierValue(stats, t.criteria_type);
    if (value >= Number(t.criteria_value || 0)) {
      current = t;
      break;
    }
  }
  if (!current) {
    current = list.find((t) => t.is_default) || list.sort((a, b) => a.criteria_value - b.criteria_value)[0] || null;
  }
  // Next tier up (the smallest criteria_value greater than current).
  if (current) {
    const higher = [...list]
      .filter((t) => Number(t.criteria_value) > Number(current.criteria_value || 0))
      .sort((a, b) => Number(a.criteria_value) - Number(b.criteria_value));
    next = higher[0] || null;
  }
  return { current, next };
}

// Build full loyalty summary for a customer.
function getLoyaltySummary(customerId) {
  const d = db();
  const stats = require('./analytics').getCustomerStats(customerId);
  const tiers = getTiers();
  const { current, next } = getTierForCustomer(stats, tiers);
  const balance = getBalance(d, customerId);
  const history = d.prepare(
    `SELECT * FROM loyalty_transactions WHERE customer_id = ? ORDER BY id DESC`
  ).all(customerId);
  let progress = null;
  if (next) {
    const value = computeTierValue(stats, next.criteria_type);
    const curVal = Number(current ? current.criteria_value : 0);
    const target = Number(next.criteria_value);
    progress = {
      nextTier: next.name,
      currentValue: value,
      target,
      remaining: Math.max(0, target - value),
      percent: Math.min(100, Math.round(((value - curVal) / Math.max(1, target - curVal)) * 100))
    };
  }
  return { balance, tier: current, nextTier: next, progress, transactions: history, stats };
}

module.exports = {
  pointsForAmount,
  getBalance,
  recalcBalance,
  recomputeEarned,
  manualAdjustment,
  awardBirthday,
  applyExpiration,
  getTiers,
  getTierForCustomer,
  computeTierValue,
  getLoyaltySummary
};
