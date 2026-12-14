'use strict';

const express = require('express');
const zod = require('zod');
const reqAuth = require('../middleware/auth').requireAuth;
const reqAdmin = require('../middleware/auth').requireAdmin;
const { asyncHandler } = require('../middleware/http');
const customers = require('../services/customers');
const analytics = require('../services/analytics');
const audit = require('../services/audit');

const router = express.Router();
router.use(reqAuth);

const customerSchema = zod.object({
  full_name: zod.string().min(1, 'Name is required'),
  phone: zod.string().min(9, 'Valid phone is required'),
  email: zod.string().email().optional().or(zod.literal('')).optional(),
  date_of_birth: zod.string().optional(),
  registration_date: zod.string().optional(),
  notes: zod.string().optional(),
  status: zod.enum(['active', 'inactive']).optional(),
  consent_sms: zod.boolean().optional(),
  opt_out: zod.boolean().optional()
});

const treatmentSchema = zod.object({
  name: zod.string().min(1, 'Treatment name is required'),
  category: zod.string().optional(),
  date_performed: zod.string().optional(),
  amount_paid: zod.number().min(0).optional(),
  notes: zod.string().optional(),
  specialist: zod.string().optional(),
  method: zod.string().optional(),
  description: zod.string().optional()
});

const paymentSchema = zod.object({
  customer_id: zod.number().optional(),
  treatment_id: zod.number().optional(),
  amount: zod.number().min(0),
  type: zod.enum(['payment', 'refund']).optional(),
  method: zod.string().optional(),
  description: zod.string().optional()
});

const adjustSchema = zod.object({
  type: zod.enum(['add', 'deduct']),
  amount: zod.number().min(0),
  reason: zod.string().optional()
});

// List customers with search, filter and sort.
router.get('/', asyncHandler(async (req, res) => {
  const { search, sort, order, status, tier } = req.query;
  const limit = req.query.limit ? parseInt(req.query.limit, 10) : 50;
  const offset = req.query.offset ? parseInt(req.query.offset, 10) : 0;
  const result = analytics.getCustomersWithStats({
    search, sort, order, status, tier, limit: Number.isFinite(limit) ? limit : 50, offset: Number.isFinite(offset) ? offset : 0
  });
  res.json(result);
})) ;

router.post('/', asyncHandler(async (req, res) => {
  const parsed = customerSchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
  try {
    const c = customers.createCustomer({ ...parsed.data, createdBy: req.user.id });
    audit.logAudit({ user: req.user, action: 'create_customer', entity: 'customer', entityId: c.id, ip: req.ip });
    res.status(201).json(c);
  } catch (e) {
    if (e.code === 'DUPLICATE_PHONE') return res.status(409).json({ error: e.message, code: e.code });
    throw e;
  }
})) ;

router.get('/:id', asyncHandler(async (req, res) => {
  const detail = customers.getCustomerDetail(parseInt(req.params.id, 10));
  if (!detail) return res.status(404).json({ error: 'Customer not found' });
  res.json(detail);
})) ;

router.put('/:id', asyncHandler(async (req, res) => {
  const parsed = customerSchema.partial().safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
  try {
    const c = customers.updateCustomer(parseInt(req.params.id, 10), { ...parsed.data, createdBy: req.user.id });
    audit.logAudit({ user: req.user, action: 'update_customer', entity: 'customer', entityId: c.id, details: parsed.data, ip: req.ip });
    res.json(c);
  } catch (e) {
    if (e.code === 'DUPLICATE_PHONE') return res.status(409).json({ error: e.message, code: e.code });
    throw e;
  }
})) ;

router.delete('/:id', reqAdmin, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const c = customers.getCustomer(id);
  if (!c) return res.status(404).json({ error: 'Customer not found' });
  customers.deleteCustomer(id);
  audit.logAudit({ user: req.user, action: 'delete_customer', entity: 'customer', entityId: id, ip: req.ip });
  res.json({ ok: true });
})) ;

// Treatments
router.post('/:id/treatments', asyncHandler(async (req, res) => {
  const parsed = treatmentSchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
  const t = customers.addTreatment(parseInt(req.params.id, 10), { ...parsed.data, createdBy: req.user.id });
  audit.logAudit({ user: req.user, action: 'add_treatment', entity: 'treatment', entityId: t.id, ip: req.ip });
  res.status(201).json(t);
})) ;

router.put('/treatments/:id', asyncHandler(async (req, res) => {
  const parsed = treatmentSchema.partial().safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
  const t = customers.updateTreatment(parseInt(req.params.id, 10), { ...parsed.data, createdBy: req.user.id });
  audit.logAudit({ user: req.user, action: 'update_treatment', entity: 'treatment', entityId: t.id, ip: req.ip });
  res.json(t);
})) ;

router.delete('/treatments/:id', reqAdmin, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  customers.deleteTreatment(id);
  audit.logAudit({ user: req.user, action: 'delete_treatment', entity: 'treatment', entityId: id, ip: req.ip });
  res.json({ ok: true });
})) ;

// Payments
router.post('/:id/payments', asyncHandler(async (req, res) => {
  const parsed = paymentSchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
  const p = customers.recordPayment({ ...parsed.data, customer_id: parseInt(req.params.id, 10), createdBy: req.user.id });
  audit.logAudit({ user: req.user, action: 'record_payment', entity: 'payment', entityId: p.id, ip: req.ip });
  res.status(201).json(p);
})) ;

router.post('/payments/:id/refund', asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const amount = req.body && req.body.amount != null ? Number(req.body.amount) : undefined;
  const r = customers.refundPayment(id, { amount, reason: req.body && req.body.reason, createdBy: req.user.id });
  audit.logAudit({ user: req.user, action: 'refund_payment', entity: 'payment', entityId: id, ip: req.ip });
  res.json(r);
})) ;

// Loyalty manual adjustment
router.post('/:id/loyalty', asyncHandler(async (req, res) => {
  const parsed = adjustSchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
  const result = customers.adjustPoints(parseInt(req.params.id, 10), { ...parsed.data, createdBy: req.user.id });
  audit.logAudit({ user: req.user, action: 'adjust_points', entity: 'customer', entityId: parseInt(req.params.id, 10), details: parsed.data, ip: req.ip });
  res.json(result);
})) ;

module.exports = router;
