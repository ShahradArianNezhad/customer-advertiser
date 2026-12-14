'use strict';

const express = require('express');
const zod = require('zod');
const reqAuth = require('../middleware/auth').requireAuth;
const reqAdmin = require('../middleware/auth').requireAdmin;
const { asyncHandler } = require('../middleware/http');
const loyalty = require('../services/loyalty');
const settings = require('../services/settings');
const customers = require('../services/customers');

const router = express.Router();
router.use(reqAuth);

// List configured tiers (with computed ordering preserved).
router.get('/tiers', asyncHandler(async (req, res) => {
  res.json(loyalty.getTiers());
})) ;

// Admin: replace tier configuration.
router.put('/tiers', reqAdmin, asyncHandler(async (req, res) => {
  const schema = zod.array(zod.object({
    id: zod.number().optional(),
    name: zod.string().min(1),
    order: zod.number().optional(),
    criteria_type: zod.enum(['lifetime_spending', 'total_visits', 'loyalty_points']),
    criteria_value: zod.number().min(0),
    color: zod.string().optional(),
    is_default: zod.boolean().optional()
  }));
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'پیکربندی سطح وفاداری نامعتبر است.' });
  const tiers = loyalty.saveTiers(parsed.data);
  res.json(tiers);
})) ;

// Per-customer loyalty summary (balance, tier, transactions).
router.get('/customers/:id', asyncHandler(async (req, res) => {
  const summary = loyalty.getLoyaltySummary(parseInt(req.params.id, 10));
  res.json(summary);
})) ;

// Preview points earned for a given spend amount using current config.
router.post('/preview', asyncHandler(async (req, res) => {
  const amount = Number(req.body && req.body.amount) || 0;
  const cfg = settings.getLoyaltyConfig();
  res.json({ amount, points: loyalty.pointsForAmount(amount, cfg) });
})) ;

// Manual points adjustment (also available via customer route).
router.post('/customers/:id/adjust', asyncHandler(async (req, res) => {
  const schema = zod.object({ type: zod.enum(['add', 'deduct']), amount: zod.number().min(0), reason: zod.string().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'تنظیم امتیاز نامعتبر است.' });
  const result = customers.adjustPoints(parseInt(req.params.id, 10), { ...parsed.data, createdBy: req.user.id });
  res.json(result);
})) ;

module.exports = router;
