'use strict';

const db = require('../db/database').getDb;
const utils = require('../lib/utils');
const { daysSince, startOfMonth } = utils;
const loyalty = require('./loyalty');

// Detailed per-customer statistics, all derived from treatment & payment records.
function getCustomerStats(customerId) {
  const d = db();
  const pay = d.prepare(
    `SELECT
        COALESCE(SUM(CASE WHEN type='payment' THEN amount ELSE 0 END),0) AS paid,
        COALESCE(SUM(CASE WHEN type='refund' THEN ABS(amount) ELSE 0 END),0) AS refunded
     FROM payments WHERE customer_id = ?`
  ).get(customerId);
  const treatments = d.prepare(
    `SELECT COUNT(*) AS c, MIN(date_performed) AS first, MAX(date_performed) AS last,
            COUNT(DISTINCT name) AS distinctNames
     FROM treatments WHERE customer_id = ?`
  ).get(customerId);
  const totalSpent = (Number(pay.paid) || 0) - (Number(pay.refunded) || 0);
  const visitCount = Number(treatments.c) || 0;
  const avgPerVisit = visitCount > 0 ? totalSpent / visitCount : 0;
  const lastVisit = treatments.last || null;
  const firstVisit = treatments.first || null;
  const balance = loyalty.getBalance(d, customerId);
  const stats = {
    totalSpent,
    visitCount,
    avgPerVisit,
    lastVisit,
    firstVisit,
    daysSinceLast: daysSince(lastVisit),
    distinctTreatments: Number(treatments.distinctNames) || 0,
    balance
  };
  const tiers = loyalty.getTiers();
  const { current } = loyalty.getTierForCustomer(stats, tiers);
  stats.tier = current ? current.name : 'Standard';
  stats.tierColor = current ? current.color : '#cbd5e1';
  return stats;
}

// Returns customers joined with computed stats + tier + balance, optionally filtered/sorted.
function getCustomersWithStats({ search, sort, order, status, tier, limit, offset } = {}) {
  const d = db();
  const customers = d.prepare('SELECT * FROM customers ORDER BY id ASC').all();
  const tiers = loyalty.getTiers();
  const enriched = customers.map((c) => {
    const stats = getCustomerStats(c.id);
    return { ...c, ...stats };
  });

  let filtered = enriched;
  if (search) {
    const q = String(search).toLowerCase();
    filtered = filtered.filter(
      (c) =>
        c.full_name.toLowerCase().includes(q) ||
        (c.phone || '').includes(q) ||
        (c.email || '').toLowerCase().includes(q)
    );
  }
  if (status) filtered = filtered.filter((c) => c.status === status);
  if (tier) filtered = filtered.filter((c) => (c.tier || '').toLowerCase() === String(tier).toLowerCase());

  const sortKey = sort || 'registration_date';
  const dir = order === 'asc' ? 1 : -1;
  filtered.sort((a, b) => {
    let av = a[sortKey];
    let bv = b[sortKey];
    if (sortKey === 'total_spent') { av = a.totalSpent; bv = b.totalSpent; }
    if (sortKey === 'visit_count' || sortKey === 'visits') { av = a.visitCount; bv = b.visitCount; }
    if (sortKey === 'balance' || sortKey === 'points') { av = a.balance; bv = b.balance; }
    if (sortKey === 'registration_date') { av = a.registration_date; bv = b.registration_date; }
    if (av == null) av = '';
    if (bv == null) bv = '';
    if (typeof av === 'string' && typeof bv === 'string') return av.localeCompare(bv) * dir;
    return ((Number(av) || 0) - (Number(bv) || 0)) * dir;
  });

  const total = filtered.length;
  const page = filtered.slice(offset || 0, (offset || 0) + (limit || filtered.length));
  return { total, customers: page };
}

function monthlyRevenueSeries(months = 12) {
  const d = db();
  const rows = [];
  const now = new Date();
  for (let i = months - 1; i >= 0; i--) {
    const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const start = new Date(dt.getFullYear(), dt.getMonth(), 1).toISOString();
    const end = new Date(dt.getFullYear(), dt.getMonth() + 1, 1).toISOString();
    const paid = d.prepare(
      `SELECT COALESCE(SUM(amount),0) AS s FROM payments
       WHERE type='payment' AND created_at >= ? AND created_at < ?`
    ).get(start, end).s;
    const refunded = d.prepare(
      `SELECT COALESCE(SUM(ABS(amount)),0) AS s FROM payments
       WHERE type='refund' AND created_at >= ? AND created_at < ?`
    ).get(start, end).s;
    const j = utils.gregorianToJalaliParts(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
    rows.push({
      month: `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`,
      label: `${utils.JALALI_MONTHS[j.jm - 1]}`,
      revenue: Math.round((Number(paid) - Number(refunded)) || 0)
    });
  }
  return rows;
}

function getDashboard() {
  const d = db();
  const now = new Date();
  const monthStart = startOfMonth(now).toISOString();

  const counts = d.prepare(
    `SELECT
       (SELECT COUNT(*) FROM customers) AS totalCustomers,
       (SELECT COUNT(*) FROM customers WHERE status='active') AS activeCustomers,
       (SELECT COALESCE(SUM(CASE WHEN type='payment' THEN amount ELSE 0 END),0)
               - COALESCE(SUM(CASE WHEN type='refund' THEN ABS(amount) ELSE 0 END),0)
        FROM payments) AS totalRevenue,
       (SELECT COALESCE(SUM(amount),0) FROM payments WHERE type='payment' AND created_at >= ?) AS revenueThisMonth,
       (SELECT COUNT(DISTINCT customer_id) FROM treatments WHERE date_performed >= ?) AS visitedThisMonth,
       (SELECT COUNT(*) FROM customers WHERE registration_date >= ?) AS newThisMonth`
  ).get(monthStart, monthStart, monthStart);

  const all = d.prepare('SELECT * FROM customers ORDER BY id ASC').all();
  const tiers = loyalty.getTiers();
  const enriched = all.map((c) => ({ ...getCustomerStats(c.id), customer: c }));

  const popular = d.prepare(
    `SELECT category, COUNT(*) AS c FROM treatments GROUP BY category ORDER BY c DESC LIMIT 6`
  ).all();
  const popularNames = d.prepare(
    `SELECT name, COUNT(*) AS c FROM treatments GROUP BY name ORDER BY c DESC LIMIT 6`
  ).all();

  const bySpending = [...enriched].sort((a, b) => b.totalSpent - a.totalSpent).slice(0, 5);
  const byLoyalty = [...enriched].sort((a, b) => b.balance - a.balance).slice(0, 5);
  const byFrequency = [...enriched].sort((a, b) => b.visitCount - a.visitCount).slice(0, 5);

  // Inactive: status inactive OR no visit in 90+ days (and has had a visit).
  const inactive = enriched.filter(
    (e) => e.customer.status === 'inactive' || (e.lastVisit && (e.daysSinceLast || 0) >= 90)
  ).slice(0, 8);

  // Customers close to next tier (within 25% of remaining target).
  const nearTier = enriched
    .map((e) => {
      const { next } = loyalty.getTierForCustomer(e, tiers);
      if (!next) return null;
      const target = Number(next.criteria_value);
      const val = next.criteria_type === 'total_visits' ? e.visitCount : next.criteria_type === 'loyalty_points' ? e.balance : e.totalSpent;
      const remaining = Math.max(0, target - val);
      const pct = target > 0 ? (val / target) * 100 : 100;
      if (pct >= 75 && pct < 100) {
        return { customer: e.customer, tier: next.name, remaining: Math.round(remaining), percent: Math.round(pct) };
      }
      return null;
    })
    .filter(Boolean)
    .slice(0, 6);

  return {
    kpis: {
      totalCustomers: counts.totalCustomers,
      activeCustomers: counts.activeCustomers,
      totalRevenue: Math.round(counts.totalRevenue),
      revenueThisMonth: Math.round(counts.revenueThisMonth),
      visitedThisMonth: counts.visitedThisMonth,
      newThisMonth: counts.newThisMonth
    },
    popularTreatments: popular,
    popularNames,
    highestSpending: bySpending.map((e) => ({ id: e.customer.id, name: e.customer.full_name, totalSpent: Math.round(e.totalSpent) })),
    mostLoyal: byLoyalty.map((e) => ({ id: e.customer.id, name: e.customer.full_name, points: e.balance })),
    mostFrequent: byFrequency.map((e) => ({ id: e.customer.id, name: e.customer.full_name, visits: e.visitCount })),
    inactiveCustomers: inactive.map((e) => ({ id: e.customer.id, name: e.customer.full_name, lastVisit: e.lastVisit, daysSinceLast: e.daysSinceLast })),
    nearNextTier: nearTier,
    revenueSeries: monthlyRevenueSeries(12)
  };
}

module.exports = { getCustomerStats, getCustomersWithStats, getDashboard, monthlyRevenueSeries };
