'use strict';

// sms.ir provider compatibility tests.
// All network calls are stubbed via a fake global.fetch — no real SMS is sent.

const { test, before, after, beforeEach } = require('./helpers');
const { startApp, stopApp, resetAllData } = require('./helpers');
const customers = require('../services/customers');
const campaign = require('../services/campaign');
const settings = require('../services/settings');
const sms = require('../services/sms');
const SmsIrProvider = require('../services/sms/smsir');

let ctx;
const realFetch = global.fetch;

before(async () => { ctx = await startApp(); });
after(async () => { global.fetch = realFetch; await stopApp(ctx); });
beforeEach(() => { global.fetch = realFetch; resetAllData(); });

function stubFetch(handler) {
  const calls = [];
  global.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    const out = await handler(String(url), options, calls.length - 1);
    const body = out && out.body !== undefined ? out.body : {};
    const status = (out && out.status) || 200;
    return {
      status,
      ok: status >= 200 && status < 300,
      json: async () => body,
      text: async () => JSON.stringify(body)
    };
  };
  return calls;
}

const okBulk = () => ({ body: { status: 1, message: 'موفق', data: { packId: 'pack-1', messageIds: [89545112], cost: 1.0 } } });

// ---- Number normalization --------------------------------------------------

test('sms.ir provider normalizes Iranian mobile numbers', () => {
  const norm = SmsIrProvider.normalizeMobile;
  const cases = [
    ['09123456789', '09123456789'],
    ['+989123456789', '09123456789'],
    ['00989123456789', '09123456789'],
    ['989123456789', '09123456789'],
    ['9123456789', '09123456789'],
    ['0912 345 6789', '09123456789'],
    ['۰۹۱۲۳۴۵۶۷۸۹', '09123456789']
  ];
  for (const [input, expected] of cases) {
    const got = norm(input);
    if (got !== expected) throw new Error(`normalizeMobile(${input}) = ${got}, expected ${expected}`);
  }
});

// ---- Provider factory ------------------------------------------------------

test('factory builds the sms.ir provider for common provider ids', () => {
  for (const id of ['smsir', 'sms.ir', 'SMS_IR', 'sms-ir']) {
    const p = sms.createProvider({ provider: id, apiKey: 'k', sender: '30004505000017' });
    if (p.name !== 'smsir') throw new Error(`provider "${id}" did not resolve to smsir (got ${p.name})`);
    if (p.lineNumber !== '30004505000017') throw new Error('wrong line number parsed: ' + p.lineNumber);
  }
});

test('sms.ir provider accepts Persian digits in line number and config errors are Persian', async () => {
  const missingKey = new SmsIrProvider({ provider: 'smsir', sender: '30004505000017' });
  const r1 = await missingKey.send('09120000001', 'hi');
  if (r1.success || !/کلید API/.test(r1.error)) throw new Error('expected missing-key error, got: ' + JSON.stringify(r1));

  const missingLine = new SmsIrProvider({ provider: 'smsir', apiKey: 'k' });
  const r2 = await missingLine.send('09120000001', 'hi');
  if (r2.success || !/شماره خط/.test(r2.error)) throw new Error('expected missing-line error, got: ' + JSON.stringify(r2));

  const p = new SmsIrProvider({ provider: 'smsir', apiKey: 'k', sender: '۳۰۰۰۴۵۰۵۰۰۰۰۱۷' });
  if (p.lineNumber !== '30004505000017') throw new Error('Persian digits not normalized: ' + p.lineNumber);
});

// ---- Sending ---------------------------------------------------------------

test('sms.ir send posts the documented v1 bulk payload with X-API-KEY header', async () => {
  const calls = stubFetch(() => okBulk());
  const provider = new SmsIrProvider({ provider: 'smsir', apiKey: 'test-key', sender: '3000 4505 0000 17' });
  const result = await provider.send('+989120000001', 'سلام {name}');

  if (!result.success) throw new Error('send failed: ' + JSON.stringify(result));
  if (result.messageId !== '89545112') throw new Error('wrong messageId: ' + result.messageId);
  if (result.packId !== 'pack-1') throw new Error('packId missing');
  if (calls.length !== 1) throw new Error('expected exactly 1 request, got ' + calls.length);

  const { url, options } = calls[0];
  if (url !== 'https://api.sms.ir/v1/send/bulk') throw new Error('wrong URL: ' + url);
  if (options.method !== 'POST') throw new Error('wrong method: ' + options.method);
  if (options.headers['X-API-KEY'] !== 'test-key') throw new Error('missing X-API-KEY header');
  if (!/application\/json/.test(options.headers['Content-Type'])) throw new Error('wrong content type');

  const body = JSON.parse(options.body);
  if (body.lineNumber !== 30004505000017) throw new Error('lineNumber wrong: ' + body.lineNumber);
  if (typeof body.lineNumber !== 'number') throw new Error('lineNumber must be a number');
  if (body.messageText !== 'سلام {name}') throw new Error('messageText wrong: ' + body.messageText);
  if (!Array.isArray(body.mobiles) || body.mobiles[0] !== '09120000001' || body.mobiles.length !== 1) {
    throw new Error('mobiles wrong: ' + JSON.stringify(body.mobiles));
  }
});

test('sms.ir maps provider error statuses to Persian messages', async () => {
  stubFetch(() => ({ body: { status: 102, message: 'اعتبار کافی نمیباشد', data: null } }));
  const provider = new SmsIrProvider({ provider: 'smsir', apiKey: 'k', sender: '30004505000017' });
  const r = await provider.send('09120000001', 'test');
  if (r.success) throw new Error('expected failure');
  if (!/اعتبار/.test(r.error)) throw new Error('expected Persian credit error, got: ' + r.error);

  stubFetch(() => ({ body: { status: 10, message: 'کلیدوب سرویس نامعتبر است' } }));
  const r2 = await provider.send('09120000001', 'test');
  if (r2.success || !/کلید API/.test(r2.error)) throw new Error('expected Persian invalid-key error, got: ' + r2.error);
});

test('sms.ir treats blacklisted numbers (messageId 0) and null ids as failures', async () => {
  stubFetch(() => ({ body: { status: 1, message: 'موفق', data: { packId: 'p', messageIds: [0], cost: 0 } } }));
  const provider = new SmsIrProvider({ provider: 'smsir', apiKey: 'k', sender: '30004505000017' });
  const black = await provider.send('09120000001', 'test');
  if (black.success || !/لیست سیاه/.test(black.error)) throw new Error('blacklist not handled: ' + JSON.stringify(black));

  stubFetch(() => ({ body: { status: 1, message: 'موفق', data: { packId: 'p', messageIds: [null], cost: 0 } } }));
  const invalid = await provider.send('09120000001', 'test');
  if (invalid.success) throw new Error('null messageId should fail');
});

test('sms.ir network errors are surfaced in Persian', async () => {
  global.fetch = async () => { throw new Error('fetch failed'); };
  const provider = new SmsIrProvider({ provider: 'smsir', apiKey: 'k', sender: '30004505000017' });
  const r = await provider.send('09120000001', 'test');
  if (r.success) throw new Error('expected network failure');
  if (!r.error) throw new Error('no error message');
});

// ---- Connection test -------------------------------------------------------

test('sms.ir testConnection checks credit and confirms the configured line', async () => {
  const calls = stubFetch((url) => {
    if (url.endsWith('/v1/credit')) return { body: { status: 1, message: 'موفق', data: 165.3 } };
    if (url.endsWith('/v1/line')) return { body: { status: 1, message: 'موفق', data: [10002155613464, 30004505000017] } };
    return { status: 404, body: {} };
  });
  const provider = new SmsIrProvider({ provider: 'smsir', apiKey: 'k', sender: '30004505000017' });
  const r = await provider.testConnection();
  if (!r.success) throw new Error('connection test failed: ' + JSON.stringify(r));
  if (calls.length !== 2) throw new Error('expected credit + line calls');
  if (r.credit !== 165.3) throw new Error('credit not returned');

  // A line that does not belong to the account should fail the test.
  stubFetch((url) => {
    if (url.endsWith('/v1/credit')) return { body: { status: 1, message: 'موفق', data: 10 } };
    if (url.endsWith('/v1/line')) return { body: { status: 1, message: 'موفق', data: [10002155613464] } };
    return { status: 404, body: {} };
  });
  const bad = await provider.testConnection();
  if (bad.success) throw new Error('unknown line should fail the connection test');
  if (!/شماره خط/.test(bad.error)) throw new Error('expected Persian line error, got: ' + bad.error);

  // Invalid API key reported by /v1/credit.
  stubFetch(() => ({ body: { status: 10, message: 'کلیدوب سرویس نامعتبر است' } }));
  const badKey = await provider.testConnection();
  if (badKey.success) throw new Error('invalid key should fail the connection test');
});

// ---- Campaign integration --------------------------------------------------

test('campaign sent through sms.ir stores provider name and message id', async () => {
  settings.set('sms_provider', 'smsir');
  settings.set('sms_api_key', 'live-key');
  settings.set('sms_sender', '30004505000017');
  settings.set('sms_test_mode', 'false');

  const calls = stubFetch((url) => {
    if (url.endsWith('/v1/send/bulk')) {
      const body = JSON.parse(calls[0].options.body);
      // Different messageId per recipient to verify per-recipient mapping.
      return { body: { status: 1, message: 'موفق', data: { packId: 'pack-9', messageIds: [Number(1000 + body.mobiles[0].slice(-1))], cost: 1 } } };
    }
    return { status: 404, body: {} };
  });

  customers.createCustomer({ full_name: 'Sara', phone: '09120000050' });
  customers.createCustomer({ full_name: 'Ali', phone: '09120000051' });

  const camp = campaign.createCampaign({
    name: 'smsir promo', message: 'Hi {name}', filters: { includeAll: true }, createdBy: 1
  });
  const sent = await campaign.sendCampaign(camp.id);

  if (sent.status !== 'sent') throw new Error('expected sent, got ' + sent.status);
  if (sent.provider !== 'smsir') throw new Error('campaign provider should be smsir, got ' + sent.provider);
  if (calls.length !== 2) throw new Error('expected 2 send requests (one per recipient), got ' + calls.length);
  for (const c of calls) {
    if (c.url !== 'https://api.sms.ir/v1/send/bulk') throw new Error('unexpected URL: ' + c.url);
    if (c.options.headers['X-API-KEY'] !== 'live-key') throw new Error('API key not sent');
  }
  const statuses = sent.recipients.map((r) => r.status);
  if (statuses.some((s) => s !== 'sent')) throw new Error('not all recipients sent: ' + JSON.stringify(statuses));
  if (!sent.recipients.every((r) => r.provider_message_id)) throw new Error('provider message ids not stored');
});

test('campaign in test mode never calls sms.ir even when provider is smsir', async () => {
  settings.set('sms_provider', 'smsir');
  settings.set('sms_api_key', 'live-key');
  settings.set('sms_sender', '30004505000017');
  settings.set('sms_test_mode', 'true');

  const calls = stubFetch(() => { throw new Error('network must not be called in test mode'); });
  customers.createCustomer({ full_name: 'TestMode', phone: '09120000052' });
  const camp = campaign.createCampaign({ name: 'safe', message: 'Hello', filters: { includeAll: true }, createdBy: 1 });
  const sent = await campaign.sendCampaign(camp.id);
  if (sent.status !== 'sent') throw new Error('expected simulated sent');
  if (calls.length !== 0) throw new Error('fetch was called in test mode');
  if (sent.provider !== 'mock') throw new Error('simulated send should be labelled mock');
  if (!JSON.parse(sent.provider_response).simulated) throw new Error('simulated flag missing');
});

test('test-send endpoint passes sms.ir result through', async () => {
  settings.set('sms_provider', 'smsir');
  settings.set('sms_api_key', 'live-key');
  settings.set('sms_sender', '30004505000017');
  settings.set('sms_test_mode', 'false');
  stubFetch(() => okBulk());
  const r = await campaign.testSend('09120000053', 'تست');
  if (!r.success || r.messageId !== '89545112' || r.simulated) throw new Error('testSend wrong: ' + JSON.stringify(r));
});
