'use strict';

const express = require('express');
const reqAuth = require('../middleware/auth').requireAuth;
const { asyncHandler } = require('../middleware/http');
const analytics = require('../services/analytics');

const router = express.Router();
router.use(reqAuth);

router.get('/', asyncHandler(async (req, res) => {
  res.json(analytics.getDashboard());
})) ;

router.get('/revenue-series', asyncHandler(async (req, res) => {
  const months = req.query.months ? parseInt(req.query.months, 10) : 12;
  res.json(analytics.monthlyRevenueSeries(Number.isFinite(months) ? months : 12));
})) ;

module.exports = router;
