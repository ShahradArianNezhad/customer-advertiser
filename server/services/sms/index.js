'use strict';

const MockProvider = require('./mock');
const KavenegarProvider = require('./kavenegar');
const SmsIrProvider = require('./smsir');
const settings = require('../settings');

// Normalize provider identifiers so "sms.ir", "sms-ir", "SMS_IR", etc. all
// resolve to the sms.ir provider.
function normalizeProviderId(value) {
  return String(value || '').toLowerCase().replace(/[\s._-]+/g, '');
}

// Factory that builds the active SMS provider from server-side settings.
// When `testMode` is on (the default), a real provider is still built for
// connection testing but the campaign dispatcher will skip real sends and
// clearly label messages as simulated.
function createProvider(configOverride) {
  const cfg = configOverride || settings.getSmsConfig();
  switch (normalizeProviderId(cfg.provider)) {
    case 'kavenegar':
      return new KavenegarProvider(cfg);
    case 'smsir':
      return new SmsIrProvider(cfg);
    case 'mock':
    default:
      return new MockProvider(cfg);
  }
}

// Build the dispatcher that the campaign service uses. If test mode is enabled
// it always returns the mock provider so nothing real is ever sent by accident.
function getDispatcher() {
  const cfg = settings.getSmsConfig();
  if (cfg.testMode) {
    return { provider: new MockProvider(cfg), simulated: true, config: cfg };
  }
  return { provider: createProvider(cfg), simulated: false, config: cfg };
}

module.exports = {
  createProvider,
  getDispatcher,
  normalizeProviderId,
  MockProvider,
  KavenegarProvider,
  SmsIrProvider
};
