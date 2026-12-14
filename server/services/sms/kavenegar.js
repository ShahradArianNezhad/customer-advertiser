'use strict';

// Kavenegar (and compatible Iranian SMS gateway) provider.
// API docs: https://kavenegar.com/rest.html
// Credentials come from server-side settings and are NEVER exposed to the client.
class KavenegarProvider {
  constructor(config = {}) {
    this.name = 'kavenegar';
    this.apiKey = config.apiKey || '';
    this.sender = config.sender || config.line || '';
  }

  get base() {
    return `https://api.kavenegar.com/v1/${this.apiKey}`;
  }

  async send(to, message) {
    if (!this.apiKey) {
      return { success: false, error: 'SMS provider API key is not configured.' };
    }
    if (!to) {
      return { success: false, error: 'Missing recipient phone number.' };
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
        error: (data && data.return && data.return.message) || `Provider error (HTTP ${res.status})`,
        raw: data
      };
    } catch (err) {
      return { success: false, error: err.message || 'Network error contacting SMS provider.' };
    }
  }

  async testConnection() {
    if (!this.apiKey) {
      return { success: false, error: 'SMS provider API key is not configured.' };
    }
    try {
      const res = await fetch(`${this.base}/account/info.json`);
      const data = await res.json().catch(() => ({}));
      if (data && data.return && data.return.status === 200) {
        return { success: true, message: 'Connected to SMS provider successfully.' };
      }
      return {
        success: false,
        error: (data && data.return && data.return.message) || `Connection failed (HTTP ${res.status})`
      };
    } catch (err) {
      return { success: false, error: err.message || 'Network error contacting SMS provider.' };
    }
  }
}

module.exports = KavenegarProvider;
