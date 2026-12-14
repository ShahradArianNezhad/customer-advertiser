'use strict';

// Development/test SMS provider. Simulates delivery; never contacts a network.
// Every send is clearly labelled "simulated" so it cannot be mistaken for a
// real message.
class MockProvider {
  constructor(config = {}) {
    this.name = 'mock';
    this.config = config;
    this.simulated = true;
  }

  async send(to, message) {
    // Simulate small latency.
    await new Promise((r) => setTimeout(r, 20));
    if (!to) {
      return { success: false, error: 'شماره تلفن گیرنده وارد نشده است', simulated: true };
    }
    // Simulate occasional failure for obviously invalid numbers to exercise
    // failure handling in the UI, but keep it deterministic for valid input.
    const digits = String(to).replace(/\D/g, '');
    if (digits.length < 9) {
      return { success: false, error: 'شماره تلفن نامعتبر (شبیه‌سازی‌شده)', simulated: true };
    }
    return {
      success: true,
      messageId: 'SIM-' + Math.random().toString(36).slice(2, 12),
      simulated: true,
      delivered: true
    };
  }

  async testConnection() {
    return { success: true, message: 'حالت شبیه‌سازی فعال است — هیچ پیامک واقعی ارسال نمی‌شود.', simulated: true };
  }
}

module.exports = MockProvider;
