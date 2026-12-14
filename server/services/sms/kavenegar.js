'use strict';

// Kavenegar (and compatible Iranian SMS gateway) provider.
// API docs: https://kavenegar.com/rest.html
// Credentials come from server-side settings and are NEVER exposed to the client.
class KavenegarProvider {
  constructor(config = {}) {
    this.name = 'kavenegar';
    this.apiKey = config.apiKey || '';
    this.sender = String(config.sender || config.line || '').replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0)).replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[^0-9]/g, '');
  }

  get base() {
    return `https://api.kavenegar.com/v1/${this.apiKey}`;
  }

  async send(to, message) {
    if (!this.apiKey) {
      return { success: false, error: 'کلید API ارائه‌دهنده پیامک پیکربندی نشده است.' };
    }
    if (!to) {
      return { success: false, error: 'شماره تلفن گیرنده وارد نشده است.' };
    }
    try {
      const body = new URLSearchParams();
      body.append('receptor', String(to).replace(/[^0-9]/g, ''));
      body.append('message', message);
      if (this.sender) body.append('sender', this.sender);

      const res = await fetch(`${this.base}/sms/send.json`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body
      });
      const data = await res.json().catch(() => ({}));
      if (data && data.return && data.return.status === 200) {
        const entry = Array.isArray(data.entries) ? data.entries[0] : data.entries;
        return {
          success: true,
          messageId: entry && entry.messageid ? String(entry.messageid) : undefined,
          providerStatus: entry ? entry.status : undefined,
          raw: data
        };
      }
      return {
        success: false,
        error: (data && data.return && data.return.message) || `خطای ارائه‌دهنده (HTTP ${res.status})`,
        raw: data
      };
    } catch (err) {
      return { success: false, error: err.message || 'خطای شبکه در ارتباط با ارائه‌دهنده پیامک.' };
    }
  }

  async testConnection() {
    if (!this.apiKey) {
      return { success: false, error: 'کلید API ارائه‌دهنده پیامک پیکربندی نشده است.' };
    }
    try {
      const res = await fetch(`${this.base}/account/info.json`);
      const data = await res.json().catch(() => ({}));
      if (data && data.return && data.return.status === 200) {
        return { success: true, message: 'اتصال به ارائه‌دهنده پیامک با موفقیت برقرار شد.' };
      }
      return {
        success: false,
        error: (data && data.return && data.return.message) || `اتصال ناموفق بود (HTTP ${res.status})`
      };
    } catch (err) {
      return { success: false, error: err.message || 'خطای شبکه در ارتباط با ارائه‌دهنده پیامک.' };
    }
  }
}

module.exports = KavenegarProvider;
