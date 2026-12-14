import { useEffect, useState, useCallback } from 'react';
import { api, type Settings } from '../api';

// Shared settings hook so other pages (Dashboard, CustomerDetail) can read
// currency and conversion without fetching separately.
let cache: Settings | null = null;
let listeners: Array<(s: Settings) => void> = [];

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
  const [settings, setSettings] = useState<Settings>(cache);

  const refresh = useCallback(async () => {
    try {
      const s = await fetchSettings();
      setSettings(s);
    } catch {
      setSettings(cache);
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
