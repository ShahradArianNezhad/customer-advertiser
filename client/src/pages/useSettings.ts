import { useEffect, useState, useCallback } from 'react';
import { api, type Settings } from '../api';

// Shared settings hook so other pages (Dashboard, CustomerDetail) can read
// currency and conversion without fetching separately.
let cache: Settings | null = null;
let listeners: Array<(s: Settings) => void> = [];

// Safe fallback used before settings are loaded (or if the fetch fails).
// Keeping the hook's return type non-nullable prevents null-deref crashes on
// the first render (which previously caused a white screen after login).
const DEFAULT_SETTINGS: Settings = {
  currency: 'Toman',
  toman_to_rial: '10',
  loyalty_points_per_unit: '1',
  loyalty_unit_toman: '100000',
  bonus_rules: '[]',
  repeat_visit_bonus: '{}',
  birthday_points: '0',
  birthday_reward_text: '',
  point_expiration_days: '0',
  sms_provider: 'mock',
  sms_api_key: '',
  sms_sender: '',
  sms_line: '',
  sms_test_mode: 'true',
  sms_default_sender_name: 'دکتر ناهید داوودی',
  clinic_name: 'کلینیک دکتر ناهید داوودی',
  clinic_phone: '',
  clinic_address: ''
};

function emit(s: Settings) {
  cache = s;
  listeners.forEach((l) => l(s));
}

export async function fetchSettings(): Promise<Settings> {
  const s = await api.get<Settings>('/settings');
  emit(s);
  return s;
}

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(cache || DEFAULT_SETTINGS);

  const refresh = useCallback(async () => {
    try {
      const s = await fetchSettings();
      setSettings(s);
    } catch {
      setSettings(cache || DEFAULT_SETTINGS);
    }
  }, []);

  useEffect(() => {
    if (!cache) refresh();
    const l = (s: Settings) => setSettings(s);
    listeners.push(l);
    return () => { listeners = listeners.filter((x) => x !== l); };
  }, [refresh]);

  return { settings, refresh };
}
