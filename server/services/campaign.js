'use strict';

const db = require('../db/database').getDb;
const { personalize } = require('../lib/placeholders');
const analytics = require('./analytics');
const loyalty = require('./loyalty');
const settings = require('./settings');
const sms = require('./sms');

// ---- Audience building ----------------------------------------------------

function normalizeFilters(filters) {
  const f = filters || {};
  return {
    includeAll: !!f.includeAll,
    tiers: Array.isArray(f.tiers) ? f.tiers : [],
    minPoints: f.minPoints !== '' && f.minPoints != null ? Number(f.minPoints) : null,
    maxPoints: f.maxPoints !== '' && f.maxPoints != null ? Number(f.maxPoints) : null,
    minSpent: f.minSpent !== '' && f.minSpent != null ? Number(f.minSpent) : null,
    maxSpent: f.maxSpent !== '' && f.maxSpent != null ? Number(f.maxSpent) : null,
    hasTreatment: f.hasTreatment || null,
    notVisitedDays: f.notVisitedDays !== '' && f.notVisitedDays != null ? Number(f.notVisitedDays) : null,
    registeredFrom: f.registeredFrom || null,
    registeredTo: f.registeredTo || null,
    minVisits: f.minVisits !== '' && f.minVisits != null ? Number(f.minVisits) : null,
    maxVisits: f.maxVisits !== '' && f.maxVisits != null ? Number(f.maxVisits) : null
  };
}

// Build the recipient list from filters, excluding customers without consent
// or who have opted out of marketing SMS.
function buildAudience(filters) {
  const f = normalizeFilters(filters);
  const all = db().prepare('SELECT * FROM customers ORDER BY id ASC').all();
  const tiers = loyalty.getTiers();
  const recipients = [];
  let excludedConsent = 0;
  let excludedFilter = 0;

  for (const c of all) {
    const stats = analytics.getCustomerStats(c.id);
    const { current } = loyalty.getTierForCustomer(stats, tiers);
    const tierName = current ? current.name : 'Standard';

    // Consent / opt-out enforcement (cannot be bypassed).
    if (c.opt_out === 1 || c.consent_sms === 0) {
      excludedConsent += 1;
      continue;
    }

    if (!f.includeAll) {
      if (f.tiers.length && !f.tiers.map((t) => String(t).toLowerCase()).includes(String(tierName).toLowerCase())) {
        excludedFilter += 1; continue;
      }
      if (f.minPoints != null && stats.balance < f.minPoints) { excludedFilter += 1; continue; }
      if (f.maxPoints != null && stats.balance > f.maxPoints) { excludedFilter += 1; continue; }
      if (f.minSpent != null && stats.totalSpent < f.minSpent) { excludedFilter += 1; continue; }
      if (f.maxSpent != null && stats.totalSpent > f.maxSpent) { excludedFilter += 1; continue; }
      if (f.hasTreatment) {
        const has = db().prepare(
          'SELECT 1 FROM treatments WHERE customer_id = ? AND (name LIKE ? OR category LIKE ?) LIMIT 1'
        ).get(c.id, `%${f.hasTreatment}%`, `%${f.hasTreatment}%`);
        if (!has) { excludedFilter += 1; continue; }
      }
      if (f.notVisitedDays != null) {
        const ds = stats.daysSinceLast;
        if (ds == null || ds < f.notVisitedDays) { excludedFilter += 1; continue; }
      }
      if (f.registeredFrom && c.registration_date && c.registration_date < f.registeredFrom) { excludedFilter += 1; continue; }
      if (f.registeredTo && c.registration_date && c.registration_date > f.registeredTo) { excludedFilter += 1; continue; }
      if (f.minVisits != null && stats.visitCount < f.minVisits) { excludedFilter += 1; continue; }
      if (f.maxVisits != null && stats.visitCount > f.maxVisits) { excludedFilter += 1; continue; }
    }

    recipients.push({ ...c, stats, tierName });
  }

  return { recipients, excludedConsent, excludedFilter, total: recipients.length };
}

function estimateRecipients(filters) {
  return buildAudience(filters).total;
}

// ---- Personalization ------------------------------------------------------

function buildContext(customer, stats) {
  const cfg = settings.getLoyaltyConfig();
  const currency = settings.get('currency', 'Toman');
  const tomanToRial = settings.get('toman_to_rial', 10);
  const fmt = (v) => require('../lib/utils').formatCurrency(v, currency, tomanToRial);
  const u = require('../lib/utils');
  return {
    name: customer.full_name,
    points: u.toPersianDigits(stats.balance),
    tier: stats.tier,
    total_spent: stats.totalSpent,
    last_visit: stats.lastVisit ? u.formatJalaliDate(stats.lastVisit.slice(0, 10)) : '—'
  };
}

function personalizeFor(customer, stats, message) {
  const ctx = buildContext(customer, stats);
  const currency = settings.get('currency', 'Toman');
  const tomanToRial = settings.get('toman_to_rial', 10);
  const fmt = (v) => require('../lib/utils').formatCurrency(v, currency, tomanToRial);
  return personalize(message, ctx, fmt);
}

// ---- Campaign persistence & sending --------------------------------------

function createCampaign({ name, message, templateId, filters, scheduledAt, createdBy }) {
  const d = db();
  const audience = buildAudience(filters);
  const now = new Date().toISOString();
  const status = scheduledAt ? 'scheduled' : 'draft';
  const info = d.prepare(
    `INSERT INTO campaigns (name, template_id, message, status, audience_filters, recipient_estimate, excluded_consent, scheduled_at, created_at, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    name,
    templateId || null,
    message,
    status,
    JSON.stringify(normalizeFilters(filters)),
    audience.total,
    audience.excludedConsent,
    scheduledAt || null,
    now,
    createdBy || null
  );
  return getCampaign(info.lastInsertRowid);
}

function getCampaign(id) {
  const d = db();
  const c = d.prepare('SELECT * FROM campaigns WHERE id = ?').get(id);
  if (!c) return null;
  c.audience_filters = require('../lib/utils').safeJsonParse(c.audience_filters, {});
  c.recipients = d.prepare('SELECT * FROM campaign_recipients WHERE campaign_id = ? ORDER BY id ASC').all(id);
  return c;
}

function listCampaigns() {
  const rows = db().prepare('SELECT * FROM campaigns ORDER BY created_at DESC').all();
  return rows.map((c) => {
    c.audience_filters = require('../lib/utils').safeJsonParse(c.audience_filters, {});
    return c;
  });
}

async function sendCampaign(campaignId) {
  const d = db();
  const campaign = getCampaign(campaignId);
  if (!campaign) throw new Error('کمپین یافت نشد');
  if (campaign.status === 'sent' || campaign.status === 'sending') {
    throw new Error('این کمپین قبلاً ارسال شده است (جلوگیری از ارسال تکراری).');
  }

  const audience = buildAudience(campaign.audience_filters);
  const { provider, simulated } = sms.getDispatcher();
  const now = new Date().toISOString();

  d.prepare('UPDATE campaigns SET status = ?, provider = ?, sent_at = ? WHERE id = ?').run(
    'sending', simulated ? 'mock' : provider.name, now, campaignId
  );

  const insertRecipient = d.prepare(
    `INSERT INTO campaign_recipients (campaign_id, customer_id, phone, personalized_message, status, sent_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  const updateRecipient = d.prepare(
    `UPDATE campaign_recipients SET status = ?, provider_message_id = ?, error = ?, sent_at = ? WHERE id = ?`
  );

  // Pre-create recipient rows so history is preserved even if a send fails.
  const rows = audience.recipients.map((r) => {
    const msg = personalizeFor(r, r.stats, campaign.message);
    const info = insertRecipient.run(campaignId, r.id, r.phone, msg, 'pending', null);
    return { id: info.lastInsertRowid, customer: r, message: msg };
  });

  let sent = 0;
  let failed = 0;
  // Sends are performed sequentially; the provider is async (real SMS or mock).
  for (const row of rows) {
    const result = await provider.send(row.customer.phone, row.message);
    if (result && result.success) {
      updateRecipient.run('sent', result.messageId || null, null, now, row.id);
      sent += 1;
    } else {
      updateRecipient.run('failed', null, (result && result.error) || 'خطای ناشناخته', now, row.id);
      failed += 1;
    }
  }

  const finalStatus = failed === 0 ? 'sent' : sent > 0 ? 'partial' : 'failed';
  d.prepare('UPDATE campaigns SET status = ?, provider_response = ? WHERE id = ?').run(
    finalStatus, JSON.stringify({ simulated, sent, failed }), campaignId
  );

  return getCampaign(campaignId);
}

// Called by the scheduler to dispatch any campaigns whose scheduled time has passed.
async function processDueCampaigns() {
  const due = db().prepare(
    `SELECT id FROM campaigns WHERE status = 'scheduled' AND scheduled_at IS NOT NULL AND scheduled_at <= ?`
  ).all(new Date().toISOString());
  const results = [];
  for (const { id } of due) {
    try {
      await sendCampaign(id);
      results.push({ id, status: 'sent' });
    } catch (e) {
      results.push({ id, status: 'error', error: e.message });
    }
  }
  return results;
}

// Send a single test SMS using the configured provider (real if not in test mode).
async function testSend(phone, message) {
  const { provider, simulated } = sms.getDispatcher();
  const result = await provider.send(phone, message || 'این یک پیام آزمایشی از سیستم مدیریت مشتریان کلینیک است.');
  return { ...result, simulated, phone };
}

async function testConnection() {
  const { provider, simulated } = sms.getDispatcher();
  const result = await provider.testConnection();
  return { ...result, simulated };
}

module.exports = {
  buildAudience,
  estimateRecipients,
  normalizeFilters,
  personalizeFor,
  createCampaign,
  getCampaign,
  listCampaigns,
  sendCampaign,
  processDueCampaigns,
  testSend,
  testConnection
};
