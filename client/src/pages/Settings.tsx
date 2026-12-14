import { useEffect, useState } from 'react';
import { api, type Settings, type LoyaltyTier } from '../api';
import { Card, CardHeader, Loading } from '../components/ui';
import { useToast } from '../toast';
import { fetchSettings, useSettings } from './settings';
import { Plus, Trash2, Zap, MessageSquare, CheckCircle2 } from 'lucide-react';

export default function Settings() {
  const { settings, refresh } = useSettings();
  const { push } = useToast();
  const [tiers, setTiers] = useState<LoyaltyTier[]>([]);
  const [smsMode, setSmsMode] = useState<{ testMode: boolean; provider: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [smsTesting, setSmsTesting] = useState(false);
  const [testResult, setTestResult] = useState<string>('');

  useEffect(() => {
    api.get<LoyaltyTier[]>('/loyalty/tiers').then(setTiers);
    api.get<{ simulated: boolean; provider: string }>('/settings/sms/mode').then(setSmsMode);
  }, [settings]);

  const saveAll = async () => {
    setSaving(true);
    try {
      await api.put('/settings', settings);
      await refresh();
      push('Settings saved successfully.');
    } catch (e: any) {
      push(e.message, 'error');
    } finally { setSaving(false); }
  };

  const update = (key: string, value: string) => {
    // Use a local copy to avoid mutating the hook's cached object directly.
    setLocal((prev) => ({ ...prev, [key]: value }));
  };

  // Keep a local working copy.
  const [local, setLocal] = useState<Settings | null>(settings);
  useEffect(() => { setLocal(settings); }, [settings]);
  if (!local) return <Card><Loading label="Loading settings…" /></Card>;
  const s = local;

  const testConnection = async () => {
    setSmsTesting(true); setTestResult('');
    try {
      const res = await api.post<{ success: boolean; message: string; simulated: boolean }>('/settings/sms/test-connection');
      setTestResult(`${res.success ? '✅ Connection OK' : '❌ Failed'} — ${res.message}${res.simulated ? ' (simulated)' : ''}`);
    } catch (e: any) { setTestResult('❌ ' + e.message); }
    finally { setSmsTesting(false); }
  };

  const saveTiers = async () => {
    await api.put('/loyalty/tiers', tiers);
    push('Loyalty tiers updated.');
    api.get<LoyaltyTier[]>('/loyalty/tiers').then(setTiers);
  };

  const updateTier = (id: number, key: string, value: any) => {
    setTiers((prev) => prev.map((t) => (t.id === id ? { ...t, [key]: value } : t)));
  };
  const addTier = () => {
    setTiers((prev) => [...prev, { id: 0, name: 'New Tier', order: prev.length, criteria_type: 'lifetime_spending', criteria_value: 0, color: '#d6b8a5', is_default: 0, active: 1 }]);
  };
  const removeTier = (id: number) => {
    if (!confirm('Remove this tier?')) return;
    setTiers((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-ink-800">Settings</h1>
          <p className="text-sm text-ink-400">Configure clinic, financial, loyalty, and SMS settings.</p>
        </div>
        <button onClick={saveAll} disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Save Settings'}</button>
      </div>

      {/* Clinic Info */}
      <Card>
        <CardHeader title="Clinic Information" />
        <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field label="Clinic Name"><input className="input" value={s.clinic_name} onChange={(e) => update('clinic_name', e.target.value)} /></Field>
          <Field label="Phone"><input className="input" value={s.clinic_phone} onChange={(e) => update('clinic_phone', e.target.value)} /></Field>
          <Field label="Address"><input className="input" value={s.clinic_address} onChange={(e) => update('clinic_address', e.target.value)} /></Field>
        </div>
      </Card>

      {/* Financial */}
      <Card>
        <CardHeader title="Currency & Financial" subtitle="Toman/Rial handling and conversion" />
        <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field label="Currency">
            <select className="input" value={s.currency} onChange={(e) => update('currency', e.target.value)}>
              <option value="Toman">Toman</option>
              <option value="Rial">Rial</option>
            </select>
          </Field>
          <Field label="Toman → Rial Rate"><input type="number" className="input" value={s.toman_to_rial} onChange={(e) => update('toman_to_rial', e.target.value)} /></Field>
          <Field label="Sender Name (default)"><input className="input" value={s.sms_default_sender_name} onChange={(e) => update('sms_default_sender_name', e.target.value)} /></Field>
        </div>
      </Card>

      {/* Loyalty rules */}
      <Card>
        <CardHeader title="Loyalty Points Rules" subtitle="Points earned per spending unit and bonuses" />
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Loyalty Unit (Toman per point)"><input type="number" className="input" value={s.loyalty_unit_toman} onChange={(e) => update('loyalty_unit_toman', e.target.value)} /></Field>
          <Field label="Points Per Unit"><input type="number" className="input" value={s.loyalty_points_per_unit} onChange={(e) => update('loyalty_points_per_unit', e.target.value)} /></Field>
          <Field label="Point Expiration (days, 0 = never)"><input type="number" className="input" value={s.point_expiration_days} onChange={(e) => update('point_expiration_days', e.target.value)} /></Field>
          <Field label="Birthday Points"><input type="number" className="input" value={s.birthday_points} onChange={(e) => update('birthday_points', e.target.value)} /></Field>
          <div className="md:col-span-2">
            <label className="label">Repeat Visit Bonus (JSON)</label>
            <textarea className="input" rows={2} value={s.repeat_visit_bonus} onChange={(e) => update('repeat_visit_bonus', e.target.value)} />
            <p className="text-xs text-ink-400 mt-1">Format: {`{"enabled": true, "after_visits": 5, "points": 25}`}</p>
          </div>
          <div className="md:col-span-2">
            <label className="label">Bonus Rules (JSON array)</label>
            <textarea className="input" rows={3} value={s.bonus_rules} onChange={(e) => update('bonus_rules', e.target.value)} />
            <p className="text-xs text-ink-400 mt-1">Format: {`[{"type":"spending_milestone","threshold":10000000,"points":100,"label":"..."}]`}</p>
          </div>
        </div>
      </Card>

      {/* Loyalty Tiers */}
      <Card>
        <CardHeader title="Loyalty Tiers" subtitle="Tier names and qualification criteria"
          action={<button onClick={addTier} className="btn-secondary"><Plus className="w-4 h-4" /> Add Tier</button>} />
        <div className="p-5 space-y-3">
          {tiers.map((t) => (
            <div key={t.id} className="flex items-center gap-3 bg-cream-50 rounded-xl p-3 border border-cream-200">
              <input type="color" value={t.color} onChange={(e) => updateTier(t.id, 'color', e.target.value)} className="w-8 h-8 rounded-lg border border-cream-300 cursor-pointer" />
              <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-2">
                <input className="input py-1.5" value={t.name} onChange={(e) => updateTier(t.id, 'name', e.target.value)} placeholder="Tier name" />
                <select className="input py-1.5" value={t.criteria_type} onChange={(e) => updateTier(t.id, 'criteria_type', e.target.value)}>
                  <option value="lifetime_spending">Lifetime Spending</option>
                  <option value="total_visits">Total Visits</option>
                  <option value="loyalty_points">Loyalty Points</option>
                </select>
                <input type="number" className="input py-1.5" value={t.criteria_value} onChange={(e) => updateTier(t.id, 'criteria_value', Number(e.target.value))} placeholder="Threshold" />
                <label className="flex items-center gap-1.5 text-xs text-ink-500 px-2">
                  <input type="checkbox" checked={!!t.is_default} onChange={(e) => updateTier(t.id, 'is_default', e.target.checked ? 1 : 0)} className="w-4 h-4 accent-rose-500" /> Default
                </label>
              </div>
              <button onClick={() => removeTier(t.id)} className="text-ink-300 hover:text-red-500 p-1"><Trash2 className="w-4 h-4" /></button>
            </div>
          ))}
          <button onClick={saveTiers} className="btn-secondary"><CheckCircle2 className="w-4 h-4" /> Save Tiers</button>
        </div>
      </Card>

      {/* SMS Configuration */}
      <Card>
        <CardHeader title="SMS Gateway Configuration" subtitle="Provider credentials are stored securely and never shown to the frontend"
          action={<span className={`badge ${smsMode?.testMode ? 'badge-draft' : 'badge-active'}`}>
            {smsMode?.testMode ? 'Test / Simulated Mode' : `${smsMode?.provider} (Live)`}
          </span>} />
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Provider">
            <select className="input" value={s.sms_provider} onChange={(e) => update('sms_provider', e.target.value)}>
              <option value="mock">Mock (Simulated)</option>
              <option value="kavenegar">Kavenegar</option>
            </select>
          </Field>
          <Field label="Test Mode">
            <select className="input" value={s.sms_test_mode} onChange={(e) => update('sms_test_mode', e.target.value)}>
              <option value="true">Test mode (simulate sends)</option>
              <option value="false">Live (real sends)</option>
            </select>
          </Field>
          <Field label="Sender / Line">
            <input className="input" value={s.sms_sender} onChange={(e) => update('sms_sender', e.target.value)} placeholder="Kavenegar line or sender name" />
          </Field>
          <Field label="API Key (securely stored)">
            <input className="input" type="password" value={s.sms_api_key} onChange={(e) => update('sms_api_key', e.target.value)} placeholder="Stored securely on server" />
            <p className="text-xs text-ink-400 mt-1">Never exposed to the frontend. Leave blank to keep existing.</p>
          </Field>
          <div className="md:col-span-2 flex items-center gap-3 pt-2">
            <button onClick={testConnection} disabled={smsTesting} className="btn-secondary">
              <Zap className="w-4 h-4" /> {smsTesting ? 'Testing…' : 'Test Connection'}
            </button>
            {testResult && <span className="text-sm text-ink-600">{testResult}</span>}
          </div>
        </div>
      </Card>

      <div className="flex justify-end">
        <button onClick={saveAll} disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Save All Settings'}</button>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
    </div>
  );
}
