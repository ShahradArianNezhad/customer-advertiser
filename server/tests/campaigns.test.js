'use strict';

const { test, before, after, beforeEach } = require('./helpers');
const { startApp, stopApp, resetAllData } = require('./helpers');
const customers = require('../services/customers');
const campaign = require('../services/campaign');
const { personalize } = require('../lib/placeholders');
const settings = require('../services/settings');

let ctx;

before(async () => { ctx = await startApp(); });
after(async () => { await stopApp(ctx); });
beforeEach(() => { resetAllData(); });

test('placeholder personalization replaces supported tokens', () => {
  const out = personalize('Hello {name}, you have {points} points as {tier}.', {
    name: 'Sara', points: 12, tier: 'Gold'
  });
  if (out !== 'Hello Sara, you have 12 points as Gold.') throw new Error('personalization failed: ' + out);
});

test('personalization ignores unsupported tokens', () => {
  const out = personalize('Hi {name} {unknown}', { name: 'A' });
  if (out !== 'Hi A {unknown}') throw new Error('unsupported token not preserved: ' + out);
});

test('audience filtering by minimum spent', () => {
  settings.set('loyalty_unit_toman', '100000');
  const c1 = customers.createCustomer({ full_name: 'Big', phone: '09120000030' });
  customers.addTreatment(c1.id, { name: 'T', amount_paid: 8000000 });
  const c2 = customers.createCustomer({ full_name: 'Small', phone: '09120000031' });
  customers.addTreatment(c2.id, { name: 'T', amount_paid: 500000 });
  const audience = campaign.buildAudience({ minSpent: 5000000 });
  if (audience.total !== 1) throw new Error('expected 1 recipient, got ' + audience.total);
  if (audience.recipients[0].id !== c1.id) throw new Error('wrong recipient selected');
});

test('audience filtering by loyalty tier', () => {
  const c1 = customers.createCustomer({ full_name: 'Goldie', phone: '09120000032' });
  customers.addTreatment(c1.id, { name: 'T', amount_paid: 25000000 }); // Gold tier
  const c2 = customers.createCustomer({ full_name: 'Standard', phone: '09120000033' });
  customers.addTreatment(c2.id, { name: 'T', amount_paid: 100000 });
  const audience = campaign.buildAudience({ tiers: ['Gold'] });
  if (audience.total !== 1) throw new Error('expected 1 gold recipient, got ' + audience.total);
});

test('audience filtering by "not visited" period', () => {
  const cOld = customers.createCustomer({ full_name: 'Old', phone: '09120000034' });
  customers.addTreatment(cOld.id, { name: 'T', amount_paid: 100000, date_performed: '2020-01-01' });
  const cNew = customers.createCustomer({ full_name: 'New', phone: '09120000035' });
  // Use a recent date so this customer is NOT considered stale.
  const recent = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  customers.addTreatment(cNew.id, { name: 'T', amount_paid: 100000, date_performed: recent });
  const audience = campaign.buildAudience({ notVisitedDays: 365 });
  if (audience.total !== 1) throw new Error('expected 1 stale recipient, got ' + audience.total);
  if (audience.recipients[0].id !== cOld.id) throw new Error('wrong stale customer');
});

test('consent enforcement excludes opted-out and non-consenting customers', () => {
  const optedOut = customers.createCustomer({ full_name: 'Out', phone: '09120000036', opt_out: true });
  const noConsent = customers.createCustomer({ full_name: 'NoConsent', phone: '09120000037', consent_sms: false });
  const ok = customers.createCustomer({ full_name: 'OK', phone: '09120000038' });
  const audience = campaign.buildAudience({ includeAll: true });
  if (audience.excludedConsent !== 2) throw new Error('expected 2 excluded by consent, got ' + audience.excludedConsent);
  if (audience.total !== 1 || audience.recipients[0].id !== ok.id) throw new Error('wrong consent filtering');
});

test('sending a campaign in test mode simulates delivery and labels it', async () => {
  const c = customers.createCustomer({ full_name: 'Recipient', phone: '09120000039' });
  const camp = campaign.createCampaign({
    name: 'Promo', message: 'Hi {name}, you have {points} points!', filters: { includeAll: true }, createdBy: 1
  });
  if (camp.status !== 'draft') throw new Error('expected draft');
  const sent = await campaign.sendCampaign(camp.id);
  if (sent.status !== 'sent') throw new Error('expected sent, got ' + sent.status);
  const resp = JSON.parse(sent.provider_response);
  if (!resp.simulated) throw new Error('campaign was not simulated in test mode');
  if (sent.recipients[0].status !== 'sent') throw new Error('recipient not marked sent');
  if (!/Hi Recipient, you have 0 points!/.test(sent.recipients[0].personalized_message)) {
    throw new Error('message not personalized: ' + sent.recipients[0].personalized_message);
  }
});

test('prevents accidental duplicate sends', async () => {
  const c = customers.createCustomer({ full_name: 'DupRecipient', phone: '09120000040' });
  const camp = campaign.createCampaign({ name: 'Dup', message: 'Hello', filters: { includeAll: true }, createdBy: 1 });
  await campaign.sendCampaign(camp.id);
  let threw = false;
  try { await campaign.sendCampaign(camp.id); } catch (e) { threw = true; }
  if (!threw) throw new Error('duplicate send was allowed');
});

test('scheduled campaigns are dispatched by the scheduler only when due', async () => {
  const c = customers.createCustomer({ full_name: 'Scheduled', phone: '09120000041' });
  const past = new Date(Date.now() - 60000).toISOString();
  const future = new Date(Date.now() + 60000 * 60).toISOString();
  const due = campaign.createCampaign({ name: 'Due', message: 'Now', filters: { includeAll: true }, scheduledAt: past, createdBy: 1 });
  const later = campaign.createCampaign({ name: 'Later', message: 'Soon', filters: { includeAll: true }, scheduledAt: future, createdBy: 1 });
  if (due.status !== 'scheduled') throw new Error('expected scheduled');
  const results = await campaign.processDueCampaigns();
  const dueAfter = campaign.getCampaign(due.id);
  const laterAfter = campaign.getCampaign(later.id);
  if (dueAfter.status !== 'sent') throw new Error('due campaign not sent by scheduler');
  if (laterAfter.status !== 'scheduled') throw new Error('future campaign wrongly sent');
});
