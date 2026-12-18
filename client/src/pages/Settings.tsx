import { useEffect, useState } from 'react';
import { api, type Settings, type LoyaltyTier } from '../api';
import { Card, CardHeader, Loading } from '../components/ui';
import { useToast } from '../toast';
import { useSettings } from './useSettings';
import { Plus, Trash2, Zap, CheckCircle2 } from 'lucide-react';
import { t } from '../i18n';

export default function SettingsPage() {
  const { settings, refresh } = useSettings();
  const { push } = useToast();
  const [tiers, setTiers] = useState<LoyaltyTier[]>([]);
  const [smsMode, setSmsMode] = useState<{ testMode: boolean; provider: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [smsTesting, setSmsTesting] = useState(false);
  const [testResult, setTestResult] = useState<string>('');

  useEffect(() => {
    api.get<LoyaltyTier[]>('/loyalty/tiers').then(setTiers);
    api.get<{ testMode: boolean; provider: string }>('/settings/sms/mode').then(setSmsMode);
  }, [settings]);

  const saveAll = async () => {
    setSaving(true);
    try {
      // Save the editable working copy, not the shared settings snapshot. The SMS
      // API key is masked by the server; omit the mask so saving other fields
      // doesn't replace the stored credential with the literal mask.
      const payload: Partial<Settings> = { ...local };
      if (payload.sms_api_key === '********') delete payload.sms_api_key;
      await api.put('/settings', payload);
      await refresh();
      push(t('toast.settingsSaved'));
    } catch (e: any) {
      push(e.message, 'error');
    } finally { setSaving(false); }
  };

  const update = (key: string, value: string) => {
    // Use a local copy to avoid mutating the hook's cached object directly.
    setLocal((prev) => ({ ...prev, [key]: value }) as Settings);
  };

  // Keep a local working copy.
  const [local, setLocal] = useState<Settings | null>(settings);
  useEffect(() => { setLocal(settings); }, [settings]);
  if (!local) return <Card><Loading label={t('common.loading')} /></Card>;
  const s = local;

  const testConnection = async () => {
    setSmsTesting(true); setTestResult('');
    try {
      const res = await api.post<{ success: boolean; message: string; simulated: boolean }>('/settings/sms/test-connection');
      setTestResult(`${res.success ? '✅ اتصال برقرار است' : '❌ ناموفق'} — ${res.message}${res.simulated ? ` (${t('settings.testSimulated')})` : ''}`);
    } catch (e: any) { setTestResult('❌ ' + e.message); }
    finally { setSmsTesting(false); }
  };

  const saveTiers = async () => {
    await api.put('/loyalty/tiers', tiers);
    push(t('toast.tiersUpdated'));
    api.get<LoyaltyTier[]>('/loyalty/tiers').then(setTiers);
  };

  const updateTier = (id: number, key: string, value: any) => {
    setTiers((prev) => prev.map((tr) => (tr.id === id ? { ...tr, [key]: value } : tr)));
  };
  const addTier = () => {
    setTiers((prev) => [...prev, { id: 0, name: t('settings.newTier'), order: prev.length, criteria_type: 'lifetime_spending', criteria_value: 0, color: '#d6b8a5', is_default: 0, active: 1 }]);
  };
  const removeTier = (id: number) => {
    if (!confirm(t('confirm.removeTier'))) return;
    setTiers((prev) => prev.filter((tr) => tr.id !== id));
  };

  const providerLabel = (p: string | undefined) =>
    p === 'kavenegar' ? t('settings.kavenegar') : p === 'smsir' ? t('settings.smsir') : t('settings.mock');

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-ink-800">{t('settings.title')}</h1>
          <p className="text-sm text-ink-400">{t('settings.subtitle')}</p>
        </div>
        <button onClick={saveAll} disabled={saving} className="btn-primary">{saving ? t('settings.saving') : t('settings.saveSettings')}</button>
      </div>

      {/* Clinic Info */}
      <Card>
        <CardHeader title={t('settings.clinicInfo')} />
        <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field label={t('settings.clinicName')}><input className="input" value={s.clinic_name} onChange={(e) => update('clinic_name', e.target.value)} /></Field>
          <Field label={t('settings.phone')}><input className="input" dir="ltr" value={s.clinic_phone} onChange={(e) => update('clinic_phone', e.target.value)} /></Field>
          <Field label={t('settings.address')}><input className="input" value={s.clinic_address} onChange={(e) => update('clinic_address', e.target.value)} /></Field>
        </div>
      </Card>

      {/* Financial */}
      <Card>
        <CardHeader title={t('settings.currencyFinancial')} subtitle={t('settings.tomanRialHandling')} />
        <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field label={t('settings.currency')}>
            <select className="input" value={s.currency} onChange={(e) => update('currency', e.target.value)}>
              <option value="Toman">{t('currency.toman')}</option>
              <option value="Rial">{t('currency.rial')}</option>
            </select>
          </Field>
          <Field label={t('settings.tomanToRial')}><input type="number" className="input" value={s.toman_to_rial} onChange={(e) => update('toman_to_rial', e.target.value)} /></Field>
          <Field label={t('settings.senderNameDefault')}><input className="input" value={s.sms_default_sender_name} onChange={(e) => update('sms_default_sender_name', e.target.value)} /></Field>
        </div>
      </Card>

      {/* Loyalty rules */}
      <Card>
        <CardHeader title={t('settings.loyaltyRules')} />
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label={t('settings.pointsPerSpending')}><input type="number" className="input" value={s.loyalty_unit_toman} onChange={(e) => update('loyalty_unit_toman', e.target.value)} /></Field>
          <Field label={t('settings.pointsPerUnit')}><input type="number" className="input" value={s.loyalty_points_per_unit} onChange={(e) => update('loyalty_points_per_unit', e.target.value)} /></Field>
          <Field label={t('settings.pointExpiration')}><input type="number" className="input" value={s.point_expiration_days} onChange={(e) => update('point_expiration_days', e.target.value)} /></Field>
          <Field label={t('settings.birthdayPoints')}><input type="number" className="input" value={s.birthday_points} onChange={(e) => update('birthday_points', e.target.value)} /></Field>
          <div className="md:col-span-2">
            <label className="label">{t('settings.repeatVisitBonus')}</label>
            <textarea className="input" rows={2} value={s.repeat_visit_bonus} onChange={(e) => update('repeat_visit_bonus', e.target.value)} />
            <p className="text-xs text-ink-400 mt-1">{t('settings.format')} {`{"enabled": true, "after_visits": 5, "points": 25}`}</p>
          </div>
          <div className="md:col-span-2">
            <label className="label">{t('settings.bonusRules')}</label>
            <textarea className="input" rows={3} value={s.bonus_rules} onChange={(e) => update('bonus_rules', e.target.value)} />
            <p className="text-xs text-ink-400 mt-1">{t('settings.format')} {`[{"type":"spending_milestone","threshold":10000000,"points":100,"label":"..."}]`}</p>
          </div>
        </div>
      </Card>

      {/* Loyalty Tiers */}
      <Card>
        <CardHeader title={t('settings.loyaltyTiers')} subtitle={t('settings.tierNamesCriteria')}
          action={<button onClick={addTier} className="btn-secondary"><Plus className="w-4 h-4" /> {t('settings.addTier')}</button>} />
        <div className="p-5 space-y-3">
          {tiers.map((tr) => (
            <div key={tr.id} className="flex items-center gap-3 bg-cream-50 rounded-xl p-3 border border-cream-200">
              <input type="color" value={tr.color} onChange={(e) => updateTier(tr.id, 'color', e.target.value)} className="w-8 h-8 rounded-lg border border-cream-300 cursor-pointer" />
              <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-2">
                <input className="input py-1.5" value={tr.name} onChange={(e) => updateTier(tr.id, 'name', e.target.value)} placeholder={t('settings.tierName')} />
                <select className="input py-1.5" value={tr.criteria_type} onChange={(e) => updateTier(tr.id, 'criteria_type', e.target.value)}>
                  <option value="lifetime_spending">{t('settings.lifetimeSpending')}</option>
                  <option value="total_visits">{t('settings.totalVisits')}</option>
                  <option value="loyalty_points">{t('settings.loyaltyPoints')}</option>
                </select>
                <input type="number" className="input py-1.5" value={tr.criteria_value} onChange={(e) => updateTier(tr.id, 'criteria_value', Number(e.target.value))} placeholder={t('settings.threshold')} />
                <label className="flex items-center gap-1.5 text-xs text-ink-500 px-2">
                  <input type="checkbox" checked={!!tr.is_default} onChange={(e) => updateTier(tr.id, 'is_default', e.target.checked ? 1 : 0)} className="w-4 h-4 accent-rose-500" /> {t('common.default')}
                </label>
              </div>
              <button onClick={() => removeTier(tr.id)} className="text-ink-300 hover:text-red-500 p-1"><Trash2 className="w-4 h-4" /></button>
            </div>
          ))}
          <button onClick={saveTiers} className="btn-secondary"><CheckCircle2 className="w-4 h-4" /> {t('settings.saveTiers')}</button>
        </div>
      </Card>

      {/* SMS Configuration */}
      <Card>
        <CardHeader title={t('settings.smsGateway')} subtitle={t('settings.smsProviderSecure')}
          action={<span className={`badge ${smsMode?.testMode ? 'badge-draft' : 'badge-active'}`}>
            {smsMode?.testMode ? t('settings.testSimulated') : `${providerLabel(smsMode?.provider)} ${t('settings.live')}`}
          </span>} />
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label={t('settings.provider')}>
            <select className="input" value={s.sms_provider} onChange={(e) => update('sms_provider', e.target.value)}>
              <option value="mock">{t('settings.mock')}</option>
              <option value="kavenegar">{t('settings.kavenegar')}</option>
              <option value="smsir">{t('settings.smsir')}</option>
            </select>
          </Field>
          <Field label={t('settings.testMode')}>
            <select className="input" value={s.sms_test_mode} onChange={(e) => update('sms_test_mode', e.target.value)}>
              <option value="true">{t('settings.testModeSimulate')}</option>
              <option value="false">{t('settings.liveSends')}</option>
            </select>
          </Field>
          <Field label={t('settings.senderLine')}>
            <input className="input" dir="ltr" value={s.sms_sender} onChange={(e) => update('sms_sender', e.target.value)} placeholder={s.sms_provider === 'smsir' ? '30004505000017' : t('settings.senderPlaceholder')} />
            {s.sms_provider === 'smsir' && <p className="text-xs text-ink-400 mt-1">{t('settings.smsirLineHint')}</p>}
          </Field>
          <Field label={t('settings.apiKey')}>
            <input className="input" type="password" value={s.sms_api_key} onChange={(e) => update('sms_api_key', e.target.value)} placeholder={t('settings.apiKeyPlaceholder')} />
            <p className="text-xs text-ink-400 mt-1">{s.sms_provider === 'smsir' ? `${t('settings.neverExposed')} ${t('settings.smsirKeyHint')}` : t('settings.neverExposed')}</p>
          </Field>
          <div className="md:col-span-2 flex items-center gap-3 pt-2">
            <button onClick={testConnection} disabled={smsTesting} className="btn-secondary">
              <Zap className="w-4 h-4" /> {smsTesting ? t('settings.testing') : t('settings.testConnection')}
            </button>
            {testResult && <span className="text-sm text-ink-600">{testResult}</span>}
          </div>
        </div>
      </Card>

      <div className="flex justify-end">
        <button onClick={saveAll} disabled={saving} className="btn-primary">{saving ? t('settings.saving') : t('settings.saveAll')}</button>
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
