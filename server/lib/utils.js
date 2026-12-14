'use strict';

const crypto = require('crypto');

function nowISO() {
  return new Date().toISOString();
}

// Persian digits (۰-۹) used for all user-facing number formatting.
const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
function toPersianDigits(value) {
  return String(value).replace(/[0-9]/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

// Jalali (Shamsi) calendar conversion — used only for display; storage stays ISO.
const JALALI_MONTHS = [
  'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'
];
function gregorianToJalali(date) {
  return gregorianToJalaliParts(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

// Gregorian (civil) -> Jalali parts. Same algorithm as client/src/lib/jalali.ts
// (verified: 2026-03-21 -> 1405/01/01, 2026-12-01 -> 1405/09/10).
function gregorianToJalaliParts(gy, gm, gd) {
  const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  let jy = gy <= 1600 ? 0 : 979;
  gy -= gy <= 1600 ? 621 : 1600;
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days =
    365 * gy +
    Math.floor((gy2 + 3) / 4) -
    Math.floor((gy2 + 99) / 100) +
    Math.floor((gy2 + 399) / 400) -
    80 +
    gd +
    g_d_m[gm - 1];
  jy += 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  let jm;
  let jd;
  if (days < 186) {
    jm = 1 + Math.floor(days / 31);
    jd = 1 + (days % 31);
  } else {
    jm = 7 + Math.floor((days - 186) / 30);
    jd = 1 + ((days - 186) % 30);
  }
  return { jy, jm, jd };
}

// Format an ISO date (yyyy-mm-dd or datetime) as a Persian Jalali date.
function formatJalaliDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  const j = gregorianToJalali(d);
  return `${toPersianDigits(j.jd)} ${JALALI_MONTHS[j.jm - 1]} ${toPersianDigits(j.jy)}`;
}

// Format a Toman/Rial amount with Persian numerals and unit (user-facing).
function formatCurrency(amount, currency = 'Toman', tomanToRial = 10) {
  const num = Number(amount) || 0;
  const withSeparators = num.toLocaleString('en-US', { maximumFractionDigits: 0 });
  if (currency === 'Rial') {
    const rial = num * Number(tomanToRial || 10);
    return `${toPersianDigits(rial.toLocaleString('en-US', { maximumFractionDigits: 0 }))} ریال`;
  }
  if (currency === 'Toman') {
    return `${toPersianDigits(withSeparators)} تومان`;
  }
  return `${toPersianDigits(withSeparators)} ${currency}`;
}

function toRial(toman, tomanToRial = 10) {
  return Number(toman) * Number(tomanToRial || 10);
}

function parseDate(value) {
  if (!value) return null;
  const d = new Date(value);
  if (isNaN(d.getTime())) return null;
  return d.toISOString();
}

function daysSince(isoDate) {
  if (!isoDate) return null;
  const d = new Date(isoDate);
  if (isNaN(d.getTime())) return null;
  const diff = Date.now() - d.getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

function startOfMonth(date = new Date()) {
  const d = new Date(date);
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function isValidPhone(phone) {
  // Accept digits, spaces, +, -, parentheses; require at least 9 digits.
  const digits = (phone || '').replace(/\D/g, '');
  return digits.length >= 9 && digits.length <= 15;
}

function maskSecret(value, visible = 4) {
  if (!value) return '';
  if (value.length <= visible) return '*'.repeat(value.length);
  return value.slice(0, visible) + '*'.repeat(Math.max(1, value.length - visible));
}

function randomToken(bytes = 16) {
  return crypto.randomBytes(bytes).toString('hex');
}

function clampInt(value, min, max) {
  const n = Math.floor(Number(value));
  if (isNaN(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function safeJsonParse(value, fallback) {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch (e) {
    return fallback;
  }
}

module.exports = {
  nowISO,
  formatCurrency,
  toPersianDigits,
  formatJalaliDate,
  gregorianToJalaliParts,
  JALALI_MONTHS,
  toRial,
  parseDate,
  daysSince,
  startOfMonth,
  isValidPhone,
  maskSecret,
  randomToken,
  clampInt,
  safeJsonParse
};
