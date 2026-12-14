'use strict';

const express = require('express');
const reqAuth = require('../middleware/auth').requireAuth;
const reqAdmin = require('../middleware/auth').requireAdmin;
const { asyncHandler } = require('../middleware/http');
const audit = require('../services/audit');

const router = express.Router();
router.use(reqAuth, reqAdmin);

router.get('/', asyncHandler(async (req, res) => {
  const limit = req.query.limit ? parseInt(req.query.limit, 10) : 100;
  const offset = req.query.offset ? parseInt(req.query.offset, 10) : 0;
  res.json(audit.list({ limit: Number.isFinite(limit) ? limit : 100, offset: Number.isFinite(offset) ? offset : 0, action: req.query.action, entity: req.query.entity }));
})) ;

module.exports = router;
