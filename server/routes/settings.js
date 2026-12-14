'use strict';

const express = require('express');
const zod = require('zod');
const reqAuth = require('../middleware/auth').requireAuth;
const reqAdmin = require('../middleware/auth').requireAdmin;
const { asyncHandler } = require('../middleware/http');
const settings = require('../services/settings');
const loyalty = require('../services/loyalty');
const campaign = require('../services/campaign');
const audit = require('../services/audit');

const router = express.Router();
router.use(reqAuth);

// Public settings (secrets masked).
router.get('/', asyncHandler(async (req, res) => {
  res.json(settings.getPublic());
})) ;

// Admin: save settings (key/value map). Secret keys are accepted but never echoed back.
router.put('/', reqAdmin, asyncHandler(async (req, res) => {
  const body = req.body || {};
  if (typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'Expected an object of settings.' });
  }
  // Only allow known keys to be set (whitelist) to avoid injection of arbitrary rows.
  const allowed = [
    'currency', 'toman_to_rial',
    'loyalty_points_per_unit', 'loyalty_unit_toman', 'bonus_rules',
    'repeat_visit_bonus', 'birthday_points', 'birthday_reward_text', 'point_expiration_days',
    'sms_provider', 'sms_api_key', 'sms_sender', 'sms_line', 'sms_test_mode', 'sms_default_sender_name',
    'clinic_name', 'clinic_phone', 'clinic_address'
  ];
  const map = {};
  for (const k of allowed) {
    if (k in body) map[k] = body[k];
  }
  settings.setMany(map);
  // Re-apply point expiration policy if it changed.
  if ('point_expiration_days' in map) loyalty.applyExpiration();
  audit.logAudit({ user: req.user, action: 'update_settings', entity: 'setting', details: Object.keys(map), ip: req.ip });
  res.json(settings.getPublic());
})) ;

// SMS test connection (uses server-side credentials).
router.post('/sms/test-connection', reqAdmin, asyncHandler(async (req, res) => {
  const result = await campaign.testConnection();
  res.json(result);
})) ;

// SMS test send to a single number.
router.post('/sms/test-send', reqAdmin, asyncHandler(async (req, res) => {
  const phone = req.body && req.body.phone;
  const message = req.body && req.body.message;
  if (!phone) return res.status(400).json({ error: 'A phone number is required.' });
  const result = await campaign.testSend(phone, message);
  res.json(result);
})) ;

// Whether the system is in simulated SMS mode (safe to expose).
router.get('/sms/mode', asyncHandler(async (req, res) => {
  res.json({ testMode: settings.getSmsConfig().testMode, provider: settings.getSmsConfig().provider });
})) ;

module.exports = router;
