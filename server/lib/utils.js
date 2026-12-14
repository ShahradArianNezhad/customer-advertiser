'use strict';

const crypto = require('crypto');

function nowISO() {
  return new Date().toISOString();
}

// Format a Toman amount with thousands separators. Optionally convert to Rial.
function formatCurrency(amount, currency = 'Toman', tomanToRial = 10) {
  const num = Number(amount) || 0;
  const withSeparators = num.toLocaleString('en-US', { maximumFractionDigits: 0 });
  if (currency === 'Toman') {
    return `${withSeparators} Toman`;
  }
  if (currency === 'Rial') {
    const rial = num * Number(tomanToRial || 10);
    return `${rial.toLocaleString('en-US', { maximumFractionDigits: 0 })} Rial`;
  }
  return `${withSeparators} ${currency}`;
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
