'use strict';

const { test, before, after } = require('./helpers');
const { startApp, stopApp, request } = require('./helpers');

let ctx;

before(async () => { ctx = await startApp(); });
after(async () => { await stopApp(ctx); });

test('network endpoint exposes LAN addresses without auth', async () => {
  const res = await request(ctx.base, 'GET', '/api/network');
  if (res.status !== 200) throw new Error('expected 200, got ' + res.status);
  if (!Array.isArray(res.data.addresses)) throw new Error('addresses must be an array');
  for (const address of res.data.addresses) {
    if (typeof address !== 'string' || !/^\d{1,3}(\.\d{1,3}){3}$/.test(address)) {
      throw new Error('unexpected address: ' + address);
    }
    if (address.startsWith('127.') || address === '0.0.0.0') {
      throw new Error('loopback address leaked: ' + address);
    }
  }
});
