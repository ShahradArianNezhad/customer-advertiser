'use strict';

const express = require('express');
const zod = require('zod');
const reqAuth = require('../middleware/auth').requireAuth;
const reqAdmin = require('../middleware/auth').requireAdmin;
const { asyncHandler } = require('../middleware/http');
const campaign = require('../services/campaign');
const audit = require('../services/audit');

const router = express.Router();
router.use(reqAuth);

const filtersSchema = zod.object({
  includeAll: zod.boolean().optional(),
  tiers: zod.array(zod.string()).optional(),
  minPoints: zod.union([zod.number(), zod.string()]).optional(),
  maxPoints: zod.union([zod.number(), zod.string()]).optional(),
  minSpent: zod.union([zod.number(), zod.string()]).optional(),
  maxSpent: zod.union([zod.number(), zod.string()]).optional(),
  hasTreatment: zod.string().optional(),
  notVisitedDays: zod.union([zod.number(), zod.string()]).optional(),
  registeredFrom: zod.string().optional(),
  registeredTo: zod.string().optional(),
  minVisits: zod.union([zod.number(), zod.string()]).optional(),
  maxVisits: zod.union([zod.number(), zod.string()]).optional()
});

// Estimate recipient audience size for given filters (no sending).
router.post('/estimate', asyncHandler(async (req, res) => {
  const parsed = filtersSchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: 'Invalid filters.' });
  const audience = campaign.buildAudience(parsed.data);
  res.json({
    count: audience.total,
    excludedConsent: audience.excludedConsent,
    excludedFilter: audience.excludedFilter,
    recipients: audience.recipients.map((r) => ({ id: r.id, name: r.full_name, phone: r.phone, tier: r.tierName, balance: r.stats.balance }))
  });
})) ;

const createSchema = zod.object({
  name: zod.string().min(1),
  message: zod.string().min(1),
  templateId: zod.number().optional(),
  filters: filtersSchema.optional().default({}),
  scheduledAt: zod.string().optional()
});

router.post('/', asyncHandler(async (req, res) => {
  const parsed = createSchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
  const c = campaign.createCampaign({
    ...parsed.data,
    createdBy: req.user.id
  });
  audit.logAudit({ user: req.user, action: 'create_campaign', entity: 'campaign', entityId: c.id, ip: req.ip });
  res.status(201).json(c);
})) ;

router.get('/', asyncHandler(async (req, res) => {
  res.json(campaign.listCampaigns());
})) ;

router.get('/:id', asyncHandler(async (req, res) => {
  const c = campaign.getCampaign(parseInt(req.params.id, 10));
  if (!c) return res.status(404).json({ error: 'Campaign not found' });
  res.json(c);
})) ;

router.post('/:id/send', asyncHandler(async (req, res) => {
  try {
    const c = await campaign.sendCampaign(parseInt(req.params.id, 10));
    audit.logAudit({ user: req.user, action: 'send_campaign', entity: 'campaign', entityId: c.id, ip: req.ip });
    res.json(c);
  } catch (e) {
    if (e.message && /duplicate send/i.test(e.message)) {
      return res.status(409).json({ error: e.message });
    }
    throw e;
  }
})) ;

router.delete('/:id', reqAdmin, asyncHandler(async (req, res) => {
  const db = require('../db/database').getDb();
  const id = parseInt(req.params.id, 10);
  db.prepare('DELETE FROM campaigns WHERE id = ?').run(id);
  audit.logAudit({ user: req.user, action: 'delete_campaign', entity: 'campaign', entityId: id, ip: req.ip });
  res.json({ ok: true });
})) ;

module.exports = router;
