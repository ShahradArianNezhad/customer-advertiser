'use strict';

// Localization (Persian/RTL/Jalali) + branding verification.
// Covers server-side Persian formatting and error messages, plus source-level
// guarantees for the client (RTL document, brand strings, Latin login fields,
// no legacy branding, no credential exposure).

const fs = require('fs');
const os = require('os');
const path = require('path');
const { test, before, after } = require('./helpers');
const { startApp, stopApp, request, cookieFrom } = require('./helpers');
const utils = require('../lib/utils');

const REPO_ROOT = path.join(__dirname, '..', '..');

let ctx;

before(async () => { ctx = await startApp(); });
after(async () => { await stopApp(ctx); });

function read(rel) {
  return fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function hasPersian(s) {
  return /[\u0600-\u06FF]/.test(s);
}

// ---------------------------------------------------------------------------
// Server-side Persian formatting
// ---------------------------------------------------------------------------

test('currency is formatted as Persian Toman with Persian numerals', () => {
  const toman = utils.formatCurrency(25000000, 'Toman', 10);
  if (toman !== '\u06F2\u06F5,\u06F0\u06F0\u06F0,\u06F0\u06F0\u06F0 \u062A\u0648\u0645\u0627\u0646') {
    throw new Error('unexpected Toman format: ' + toman);
  }
  const rial = utils.formatCurrency(1000, 'Rial', 10);
  if (rial !== '\u06F1\u06F0,\u06F0\u06F0\u06F0 \u0631\u06CC\u0627\u0644') {
    throw new Error('unexpected Rial format: ' + rial);
  }
  if (utils.formatCurrency(0, 'Toman', 10) !== '\u06F0 \u062A\u0648\u0645\u0627\u0646') {
    throw new Error('zero amount should render as ۰ تومان');
  }
});

test('dates are displayed in the Jalali (Shamsi) calendar with Persian numerals', () => {
  const nowruz = utils.formatJalaliDate('2026-03-21');
  if (nowruz !== '\u06F1 \u0641\u0631\u0648\u0631\u062F\u06CC\u0646 \u06F1\u06F4\u06F0\u06F5') {
    throw new Error('expected 1 Farvardin 1405, got: ' + nowruz);
  }
  const azar = utils.formatJalaliDate('2026-12-01');
  if (azar !== '\u06F1\u06F0 \u0622\u0630\u0631 \u06F1\u06F4\u06F0\u06F5') {
    throw new Error('expected 10 Azar 1405, got: ' + azar);
  }
  if (utils.formatJalaliDate('') !== '\u2014') throw new Error('empty date should render as em dash');
  if (utils.formatJalaliDate('not-a-date') !== '\u2014') throw new Error('invalid date should render as em dash');
});

test('toPersianDigits converts Latin digits', () => {
  if (utils.toPersianDigits('abc123') !== 'abc\u06F1\u06F2\u06F3') {
    throw new Error('digit conversion failed: ' + utils.toPersianDigits('abc123'));
  }
});

// ---------------------------------------------------------------------------
// Server-side Persian error / validation messages
// ---------------------------------------------------------------------------

test('authentication error messages are Persian', async () => {
  const bad = await request(ctx.base, 'POST', '/api/auth/login', {
    body: { username: 'nahid', password: 'wrong-password' }
  });
  if (bad.status !== 401) throw new Error('expected 401, got ' + bad.status);
  if (bad.data.error !== 'نام کاربری یا رمز عبور اشتباه است.') {
    throw new Error('login error not Persian: ' + bad.data.error);
  }

  const unauth = await request(ctx.base, 'GET', '/api/customers');
  if (unauth.status !== 401) throw new Error('expected 401, got ' + unauth.status);
  if (unauth.data.error !== 'احراز هویت لازم است.') {
    throw new Error('auth error not Persian: ' + unauth.data.error);
  }
});

test('validation errors from zod are Persian', async () => {
  const login = await request(ctx.base, 'POST', '/api/auth/login', {
    body: { username: 'nahid', password: 'nahid123' }
  });
  if (login.status !== 200) throw new Error('login failed: ' + login.status);
  const cookie = cookieFrom(login.setCookie);

  // Missing required fields -> zod error map should produce Persian text.
  const res = await request(ctx.base, 'POST', '/api/templates', {
    cookies: cookie,
    body: {}
  });
  if (res.status !== 400) throw new Error('expected 400, got ' + res.status);
  if (!hasPersian(res.data.error || '')) {
    throw new Error('validation error not Persian: ' + res.data.error);
  }

  // Not-found errors are Persian too.
  const missing = await request(ctx.base, 'GET', '/api/customers/999999', { cookies: cookie });
  if (missing.status !== 404) throw new Error('expected 404, got ' + missing.status);
  if (missing.data.error !== 'مشتری یافت نشد') {
    throw new Error('404 not Persian: ' + missing.data.error);
  }
});

// ---------------------------------------------------------------------------
// Client source-level guarantees (RTL, branding, Latin login, no creds)
// ---------------------------------------------------------------------------

test('document is RTL Persian with the clinic brand as the title', () => {
  const html = read('client/index.html');
  if (!html.includes('dir="rtl"')) throw new Error('index.html missing dir="rtl"');
  if (!html.includes('lang="fa"')) throw new Error('index.html missing lang="fa"');
  if (!html.includes('کلینیک دکتر ناهید داوودی')) throw new Error('index.html missing brand title');
  if (!html.includes('Vazirmatn')) throw new Error('index.html missing Persian font');
});

test('login username/password fields stay Latin (dir=ltr), both present', () => {
  const login = read('client/src/pages/Login.tsx');
  const ltrCount = (login.match(/dir="ltr"/g) || []).length;
  if (ltrCount < 2) throw new Error('expected dir="ltr" on both login inputs, found ' + ltrCount);
  // The login inputs must not apply any Persian-digit conversion handlers.
  if (login.includes('toPersianDigits')) {
    throw new Error('login fields must not apply Persian digit conversion');
  }
});

test('i18n dictionary carries the brand and core Persian labels', () => {
  const i18n = read('client/src/i18n.ts');
  const markers = [
    'کلینیک دکتر ناهید داوودی',
    'دکتر ناهید داوودی',
    'داشبورد',
    'مشتریان',
    'کمپین‌های پیامکی',
    'قالب‌های پیام',
    'تنظیمات',
    'خروج',
    'ذخیره',
    'انصراف',
    'تومان',
    'ورود',
    'رمز عبور'
  ];
  for (const m of markers) {
    if (!i18n.includes(m)) throw new Error('i18n dictionary missing: ' + m);
  }
});

test('no legacy Ziba branding remains anywhere in the client', () => {
  const files = [
    ...walk(path.join(REPO_ROOT, 'client')).filter((f) => /\.(tsx?|jsx?|html|css|svg|json)$/.test(f))
  ];
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    if (/Ziba/i.test(src)) throw new Error('legacy branding found in ' + path.relative(REPO_ROOT, f));
  }
});

test('default credentials are not exposed anywhere in frontend code', () => {
  const files = walk(path.join(REPO_ROOT, 'client')).filter((f) => /\.(tsx?|jsx?|html|css)$/.test(f));
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    if (src.includes('nahid123')) {
      throw new Error('password exposed in frontend file ' + path.relative(REPO_ROOT, f));
    }
  }
});

test('Persian text is used for the sidebar, login, and dashboard branding', () => {
  const layout = read('client/src/components/Layout.tsx');
  if (!layout.includes('BRAND')) throw new Error('sidebar missing brand reference');
  if (!layout.includes('t(')) throw new Error('sidebar missing i18n labels');
  const app = read('client/src/App.tsx');
  if (!app.includes('BRAND')) throw new Error('loading screen missing brand reference');
  const login = read('client/src/pages/Login.tsx');
  if (!login.includes('BRAND')) throw new Error('login missing brand reference');
  if (!login.includes('dir="ltr"')) throw new Error('login must keep Latin input fields');
});

test('client Jalali module renders Persian dates (imported as ESM)', async () => {
  // Node loads .ts as CommonJS inside this package, so copy the pure module to
  // a temp ESM package for import. This exercises the real client code.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jalali-test-'));
  fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({ type: 'module' }));
  fs.copyFileSync(path.join(REPO_ROOT, 'client/src/lib/jalali.ts'), path.join(tmp, 'jalali.ts'));
  try {
    const mod = await import('file://' + path.join(tmp, 'jalali.ts'));
    const nowruz = mod.formatJalaliDate('2026-03-21');
    if (nowruz !== '۱ فروردین ۱۴۰۵') throw new Error('client formatJalaliDate wrong: ' + nowruz);
    const digits = mod.toPersianDigits('2026');
    if (digits !== '۲۰۲۶') throw new Error('client toPersianDigits wrong: ' + digits);
    const iso = mod.jalaliToISO(1405, 1, 1);
    if (iso !== '2026-03-21') throw new Error('client jalaliToISO wrong: ' + iso);
    const g = mod.jalaliToGregorian(1405, 9, 10);
    const gy = g instanceof Date ? g.getFullYear() : g.gy;
    if (gy !== 2026) throw new Error('client jalaliToGregorian wrong: ' + JSON.stringify(g));
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) { /* ignore */ }
  }
});
