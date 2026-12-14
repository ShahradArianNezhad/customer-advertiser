'use strict';

// sms.ir (ایده‌پردازان) SMS gateway provider — official v1 REST API.
// API docs: https://sms.ir/rest-api/
// Base URL: https://api.sms.ir
// Authentication: the API key is sent in the `X-API-KEY` header. Keys are
// created in the sms.ir panel under "برنامه‌نویسان" (developers).
// The sender line number (`lineNumber`) is mandatory for sending.
// Credentials come from server-side settings and are NEVER exposed to the client.

const DEFAULT_BASE_URL = 'https://api.sms.ir';

// Persian explanations for sms.ir status codes (send / account endpoints).
const STATUS_MESSAGES = {
  0: 'خطای داخلی سامانه sms.ir رخ داده است.',
  10: 'کلید API سامانه sms.ir نامعتبر است.',
  11: 'کلید API سامانه sms.ir غیرفعال شده است.',
  12: 'کلید API سامانه sms.ir محدود به IP‌های تعریف‌شده است.',
  13: 'حساب کاربری sms.ir غیرفعال است.',
  14: 'حساب کاربری sms.ir در حالت تعلیق قرار دارد.',
  20: 'تعداد درخواست‌ها از حد مجاز sms.ir بیشتر است.',
  101: 'شماره خط ارسال‌کننده نامعتبر است.',
  102: 'اعتبار حساب sms.ir کافی نیست.',
  103: 'متن پیامک خالی است.',
  104: 'شماره موبایل گیرنده نادرست است.',
  105: 'تعداد موبایل‌ها بیشتر از حد مجاز (۱۰۰ عدد) است.',
  106: 'تعداد متن‌ها بیشتر از حد مجاز (۱۰۰ عدد) است.',
  107: 'لیست موبایل‌ها خالی است.',
  108: 'لیست متن‌ها خالی است.',
  109: 'زمان ارسال نامعتبر است.',
  110: 'تعداد شماره موبایل‌ها و متن‌ها برابر نیستند.',
  111: 'با این شناسه ارسالی ثبت نشده است.',
  112: 'رکوردی برای حذف یافت نشد.',
  113: 'قالب پیامک یافت نشد.',
  114: 'طول مقدار پارامتر بیش از حد مجاز است.',
  115: 'شماره موبایل در لیست سیاه سامانه sms.ir است.',
  116: 'نام پارامتر نمی‌تواند خالی باشد.',
  117: 'متن ارسال‌شده مورد تأیید نیست.',
  118: 'تعداد پیام‌ها بیش از حد مجاز است.',
  119: 'برای استفاده از قالب شخصی‌سازی‌شده باید پلن خود را ارتقا دهید.',
  123: 'خط ارسال‌کننده نیاز به فعال‌سازی دارد.'
};

// Convert Persian (۰-۹) and Arabic-Indic (٠-٩) digits to Latin digits.
function toLatinDigits(value) {
  return String(value == null ? '' : value)
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

// Extract a digits-only string (used for the sender lineNumber).
function digitsOnly(value) {
  return toLatinDigits(value).replace(/\D/g, '');
}

// Normalize an Iranian mobile number to the 09xxxxxxxxx form sms.ir expects.
// Handles +98 / 0098 / 98 prefixes and Persian/Arabic digits.
function normalizeMobile(raw) {
  let digits = toLatinDigits(raw).replace(/\D/g, '');
  if (digits.startsWith('0098')) digits = digits.slice(4);
  else if (digits.startsWith('98') && digits.length >= 12) digits = digits.slice(2);
  if (digits.length === 10 && digits.startsWith('9')) digits = '0' + digits;
  return digits;
}

function networkError(err) {
  if (err && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
    return 'زمان ارتباط با سرویس sms.ir به پایان رسید.';
  }
  return (err && err.message) || 'خطای شبکه در ارتباط با سرویس sms.ir.';
}

class SmsIrProvider {
  constructor(config = {}) {
    this.name = 'smsir';
    this.apiKey = String(config.apiKey || '').trim();
    // The settings UI stores the sender line in `sender`; env/config may use
    // `line`. Both are accepted; only digits matter for sms.ir's lineNumber.
    const rawLine = config.line || config.sender || '';
    this.lineNumber = digitsOnly(rawLine);
    this.baseUrl = String(config.baseUrl || process.env.SMSIR_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
  }

  headers() {
    return {
      'X-API-KEY': this.apiKey,
      Accept: 'application/json',
      'Content-Type': 'application/json'
    };
  }

  async request(path, options = {}) {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: options.method || 'GET',
      headers: this.headers(),
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined
    });
    let data = {};
    try {
      data = await res.json();
    } catch (_) {
      data = {};
    }
    return { res, data };
  }

  // Build a Persian error message from an sms.ir response payload.
  apiError(data, res) {
    const status = data && typeof data.status === 'number' ? data.status : null;
    if (status !== null && STATUS_MESSAGES[status]) return STATUS_MESSAGES[status];
    if (data && data.message) return String(data.message);
    return `خطای ارائه‌دهنده sms.ir (HTTP ${res ? res.status : '---'})`;
  }

  validateConfig() {
    if (!this.apiKey) return 'کلید API سامانه sms.ir پیکربندی نشده است.';
    if (!this.lineNumber) return 'شماره خط ارسال‌کننده (lineNumber) سامانه sms.ir پیکربندی نشده است.';
    if (!Number.isSafeInteger(Number(this.lineNumber))) return 'شماره خط ارسال‌کننده (lineNumber) نامعتبر است.';
    return null;
  }

  async send(to, message) {
    const cfgError = this.validateConfig();
    if (cfgError) return { success: false, error: cfgError };

    const mobile = normalizeMobile(to);
    if (!mobile) return { success: false, error: 'شماره تلفن گیرنده وارد نشده است.' };

    const text = message == null ? '' : String(message);
    if (!text.trim()) return { success: false, error: 'متن پیامک خالی است.' };

    try {
      const { res, data } = await this.request('/v1/send/bulk', {
        method: 'POST',
        body: {
          lineNumber: Number(this.lineNumber),
          messageText: text,
          mobiles: [mobile]
        }
      });

      if (data && data.status === 1) {
        const payload = data.data || {};
        const ids = Array.isArray(payload.messageIds) ? payload.messageIds : [];
        const messageId = ids.length ? ids[0] : null;
        // sms.ir returns 0 for blacklisted numbers and null when the number is
        // invalid or the message text exceeds the allowed length.
        if (messageId === 0 || messageId === '0') {
          return {
            success: false,
            error: 'شماره موبایل در لیست سیاه سامانه sms.ir است.',
            providerStatus: data.status,
            raw: data
          };
        }
        if (messageId == null) {
          return {
            success: false,
            error: 'شماره موبایل نادرست است یا متن پیامک بیش از حد مجاز است.',
            providerStatus: data.status,
            raw: data
          };
        }
        return {
          success: true,
          messageId: String(messageId),
          packId: payload.packId || undefined,
          cost: payload.cost,
          providerStatus: data.status,
          raw: data
        };
      }

      return {
        success: false,
        error: this.apiError(data, res),
        providerStatus: data ? data.status : undefined,
        raw: data
      };
    } catch (err) {
      return { success: false, error: networkError(err) };
    }
  }

  async testConnection() {
    const cfgError = this.validateConfig();
    if (cfgError) return { success: false, error: cfgError };

    const lineNumber = String(Number(this.lineNumber));
    try {
      const credit = await this.request('/v1/credit');
      if (!credit.data || credit.data.status !== 1) {
        return { success: false, error: this.apiError(credit.data, credit.res) };
      }

      // Best-effort check: confirm the configured line belongs to this account.
      try {
        const lines = await this.request('/v1/line');
        if (lines.data && lines.data.status === 1 && Array.isArray(lines.data.data)) {
          const available = lines.data.data.map((n) => String(n));
          if (!available.includes(lineNumber)) {
            return {
              success: false,
              error: `شماره خط ${lineNumber} در حساب sms.ir یافت نشد یا فعال نیست.`
            };
          }
        }
      } catch (_) {
        // Line listing is optional; the credit check above already proved the key.
      }

      const balance = credit.data.data;
      const balanceText = balance == null ? '' : ` اعتبار فعلی: ${Number(balance).toLocaleString('en-US')}`;
      return {
        success: true,
        message: `اتصال به sms.ir با موفقیت برقرار شد.${balanceText}`,
        credit: balance
      };
    } catch (err) {
      return { success: false, error: networkError(err) };
    }
  }
}

SmsIrProvider.normalizeMobile = normalizeMobile;
SmsIrProvider.STATUS_MESSAGES = STATUS_MESSAGES;

module.exports = SmsIrProvider;
