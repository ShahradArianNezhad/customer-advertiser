'use strict';

require('dotenv').config();
const path = require('path');
const fs = require('fs');
const os = require('os');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const { initDatabase } = require('./db/database');
require('./lib/zod-fa'); // Install Persian validation messages app-wide.
const { asyncHandler, errorHandler } = require('./middleware/http');
const attachUser = require('./middleware/auth').attachUser;

const authRoutes = require('./routes/auth');
const customerRoutes = require('./routes/customers');
const loyaltyRoutes = require('./routes/loyalty');
const settingsRoutes = require('./routes/settings');
const dashboardRoutes = require('./routes/dashboard');
const campaignRoutes = require('./routes/campaigns');
const templateRoutes = require('./routes/templates');
const userRoutes = require('./routes/users');
const auditRoutes = require('./routes/audit');
const backupRoutes = require('./routes/backup');
const appointmentRoutes = require('./routes/appointments');

const campaign = require('./services/campaign');
const customers = require('./services/customers');
const loyalty = require('./services/loyalty');

function lanAddresses() {
  const addresses = [];
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const net of interfaces[name] || []) {
      const isV4 = net.family === 'IPv4' || net.family === 4;
      if (isV4 && !net.internal && !addresses.includes(net.address)) {
        addresses.push(net.address);
      }
    }
  }
  return addresses;
}

function buildApp() {
  const app = express();

  app.use(helmet({ contentSecurityPolicy: false }));
  const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());
  app.use(attachUser);

  // Health check.
  app.get('/api/health', (req, res) => res.json({ ok: true, time: new Date().toISOString() }));

  // LAN addresses so the frontend can display the network URL other devices
  // on the same network use to open the app (shown on the login page/sidebar).
  app.get('/api/network', (req, res) => res.json({ addresses: lanAddresses() }));

  app.use('/api/auth', authRoutes);
  app.use('/api/customers', customerRoutes);
  app.use('/api/loyalty', loyaltyRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/campaigns', campaignRoutes);
  app.use('/api/templates', templateRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/audit', auditRoutes);
  app.use('/api/backups', backupRoutes);
  app.use('/api/appointments', appointmentRoutes);

  // Serve built frontend (production). In dev, Vite serves the client instead.
  const dist = path.join(__dirname, '..', 'client', 'dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.get(/^\/(?!api).*/, (req, res) => {
      res.sendFile(path.join(dist, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}

function startScheduler() {
  let lastBirthday = '';
  let lastExpiration = 0;
  setInterval(() => {
    try {
      campaign.processDueCampaigns();
      const today = new Date().toDateString();
      if (today !== lastBirthday) {
        customers.awardBirthdaysForToday();
        lastBirthday = today;
      }
      const now = Date.now();
      if (now - lastExpiration > 60 * 60 * 1000) {
        loyalty.applyExpiration();
        lastExpiration = now;
      }
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error('[scheduler] error', e.message);
    }
  }, 60 * 1000);
}

function main() {
  initDatabase();
  const app = buildApp();
  const port = process.env.PORT || 3000;
  app.listen(port, () => {
    // eslint-disable-next-line no-console
    // Never log credentials here (security requirement).
    console.log(`Beauty Clinic CRM server listening on http://localhost:${port}`);
    // Mirror Vite's dev output so production runs also print reachable
    // network URLs (only when this server is the one serving the frontend).
    if (process.env.NODE_ENV === 'production') {
      for (const address of lanAddresses()) {
        console.log(`Beauty Clinic CRM network URL: http://${address}:${port}`);
      }
    }
  });
  startScheduler();
}

if (require.main === module) {
  main();
}

module.exports = { buildApp, main };
