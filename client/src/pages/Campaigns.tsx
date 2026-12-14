import { useEffect, useState, useCallback } from 'react';
import {
  MessageSquare, Plus, Send, Trash2, Eye, Users,
  AlertTriangle, Sparkles
} from 'lucide-react';
import { api, type Campaign, type Template } from '../api';
import { formatDateTime, formatNumber } from '../lib/format';
import { Card, CardHeader, Loading, EmptyState, Modal } from '../components/ui';
import { JalaliDateTimePicker } from '../components/JalaliDatePicker';
import { useToast } from '../toast';
import { t } from '../i18n';

const TIERS = ['Standard', 'Silver', 'Gold', 'VIP'];

export default function Campaigns() {
  const { push } = useToast();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([api.get<Campaign[]>('/campaigns'), api.get<Template[]>('/templates')])
      .then(([c, tpl]) => { setCampaigns(c); setTemplates(tpl); })
      .catch((e) => push(e.message, 'error'))
      .finally(() => setLoading(false));
  }, [push]);

  useEffect(() => { load(); }, [load]);

  const sendCampaign = async (c: Campaign) => {
    if (c.status === 'sent' || c.status === 'sending') return;
    try {
      const res = await api.post<Campaign>(`/campaigns/${c.id}/send`);
      const sent = res.recipients?.filter((r) => r.status === 'sent').length || 0;
      const failed = res.recipients?.filter((r) => r.status === 'failed').length || 0;
      const simulated = res.provider === 'mock';
      push(simulated
        ? t('toast.campaignSimulated', { sent: formatNumber(sent), failed: formatNumber(failed) })
        : t('toast.campaignSent', { sent: formatNumber(sent), failed: formatNumber(failed) }));
      load();
    } catch (e: any) { push(e.message, 'error'); }
  };

  const deleteCampaign = async (id: number) => {
    if (!confirm(t('confirm.deleteCampaign'))) return;
    await api.del(`/campaigns/${id}`);
    push(t('toast.campaignDeleted'));
    load();
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-ink-800">{t('campaigns.title')}</h1>
          <p className="text-sm text-ink-400">{t('campaigns.subtitle')}</p>
        </div>
        <button onClick={() => setCreating(true)} className="btn-primary"><Plus className="w-4 h-4" /> {t('campaigns.newCampaign')}</button>
      </div>

      <Card className="overflow-hidden">
        {loading ? <Loading label={t('common.loading')} /> :
          campaigns.length === 0 ? <EmptyState icon={<MessageSquare className="w-8 h-8" />} title={t('campaigns.noCampaigns')} hint={t('campaigns.createFirst')} /> :
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[640px] md:min-w-0">
              <thead>
                <tr className="text-xs text-ink-400 border-b border-cream-200 bg-cream-50/50">
                  <th className="text-start font-medium px-5 py-3">{t('campaigns.campaign')}</th>
                  <th className="text-start font-medium px-5 py-3">{t('campaigns.status')}</th>
                  <th className="text-center font-medium px-5 py-3">{t('campaigns.recipients')}</th>
                  <th className="text-start font-medium px-5 py-3">{t('campaigns.scheduled')}</th>
                  <th className="text-start font-medium px-5 py-3">{t('campaigns.sent')}</th>
                  <th className="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200">
                {campaigns.map((c) => {
                  const resp = c.provider_response ? safeJson(c.provider_response) : null;
                  const simulated = c.provider === 'mock';
                  return (
                    <tr key={c.id} className="hover:bg-cream-50 transition-colors">
                      <td className="px-5 py-3">
                        <p className="font-medium text-ink-700">{c.name}</p>
                        <p className="text-xs text-ink-400 line-clamp-1 max-w-xs">{c.message}</p>
                        {simulated && c.status !== 'draft' && <span className="badge badge-draft mt-1">{t('campaigns.simulatedSend')}</span>}
                      </td>
                      <td className="px-5 py-3"><span className={`badge badge-${c.status}`}>{t(`status.${c.status}`)}</span></td>
                      <td className="px-5 py-3 text-center text-ink-600">
                        {c.status === 'sent' || c.status === 'partial' || c.status === 'failed'
                          ? (resp ? `${formatNumber(resp.sent || 0)}/${formatNumber(resp.sent + (resp.failed || 0))}` : formatNumber(c.recipient_estimate))
                          : formatNumber(c.recipient_estimate)}
                        {c.excluded_consent > 0 && <span className="text-xs text-ink-300 block">{t('campaigns.excludedConsent', { n: formatNumber(c.excluded_consent) })}</span>}
                      </td>
                      <td className="px-5 py-3 text-ink-500">{c.scheduled_at ? formatDateTime(c.scheduled_at) : '—'}</td>
                      <td className="px-5 py-3 text-ink-500">{c.sent_at ? formatDateTime(c.sent_at) : '—'}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {(c.status === 'draft' || c.status === 'scheduled') && (
                            <button onClick={() => sendCampaign(c)} className="btn-primary py-1.5 px-3 text-xs">
                              <Send className="w-3.5 h-3.5" /> {t('campaigns.send')}
                            </button>
                          )}
                          <button onClick={() => deleteCampaign(c.id)} className="text-ink-300 hover:text-red-500 p-1"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        }
      </Card>

      {creating && <CampaignBuilder templates={templates} onClose={() => setCreating(false)} onCreated={() => { load(); }} />}
    </div>
  );
}

function safeJson(s: string) { try { return JSON.parse(s); } catch { return null; } }

function CampaignBuilder({ templates, onClose, onCreated }: {
  templates: Template[]; onClose: () => void; onCreated: () => void;
}) {
  const { push } = useToast();
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [estimate, setEstimate] = useState<{ count: number; excludedConsent: number } | null>(null);
  const [estimating, setEstimating] = useState(false);
  const [saving, setSaving] = useState(false);

  // Filters
  const [includeAll, setIncludeAll] = useState(true);
  const [tiers, setTiers] = useState<string[]>([]);
  const [minPoints, setMinPoints] = useState('');
  const [maxPoints, setMaxPoints] = useState('');
  const [minSpent, setMinSpent] = useState('');
  const [maxSpent, setMaxSpent] = useState('');
  const [hasTreatment, setHasTreatment] = useState('');
  const [notVisitedDays, setNotVisitedDays] = useState('');
  const [minVisits, setMinVisits] = useState('');

  const onTemplateChange = (id: string) => {
    setTemplateId(id);
    const tpl = templates.find((x) => String(x.id) === id);
    if (tpl) setMessage(tpl.content);
  };

  const buildFilters = () => {
    const f: any = { includeAll };
    if (tiers.length) f.tiers = tiers;
    if (minPoints) f.minPoints = Number(minPoints);
    if (maxPoints) f.maxPoints = Number(maxPoints);
    if (minSpent) f.minSpent = Number(minSpent);
    if (maxSpent) f.maxSpent = Number(maxSpent);
    if (hasTreatment) f.hasTreatment = hasTreatment;
    if (notVisitedDays) f.notVisitedDays = Number(notVisitedDays);
    if (minVisits) f.minVisits = Number(minVisits);
    return f;
  };

  const doEstimate = async () => {
    setEstimating(true);
    try {
      const res = await api.post<{ count: number; excludedConsent: number }>('/campaigns/estimate', buildFilters());
      setEstimate(res);
    } catch (e: any) { push(e.message, 'error'); }
    finally { setEstimating(false); }
  };

  const save = async () => {
    if (!name.trim() || !message.trim()) return;
    setSaving(true);
    try {
      await api.post('/campaigns', {
        name: name.trim(),
        message,
        templateId: templateId ? Number(templateId) : undefined,
        filters: buildFilters(),
        scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : undefined
      });
      push(t('toast.campaignCreated'));
      onCreated();
      onClose();
    } catch (e: any) { push(e.message, 'error'); }
    finally { setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title={t('campaigns.newSmsCampaign')} size="xl"
      footer={<>
        <button onClick={onClose} className="btn-secondary">{t('common.cancel')}</button>
        <button onClick={doEstimate} disabled={estimating} className="btn-secondary"><Eye className="w-4 h-4" /> {estimating ? t('common.loading') : t('campaigns.estimateRecipients')}</button>
        <button onClick={save} disabled={saving} className="btn-primary">{saving ? t('campaigns.saving') : t('campaigns.saveCampaign')}</button>
      </>}>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Message editor */}
        <div className="space-y-4">
          <div>
            <label className="label">{t('campaigns.campaignName')}</label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('campaigns.namePlaceholder')} />
          </div>
          <div>
            <label className="label">{t('campaigns.templateOptional')}</label>
            <select className="input" value={templateId} onChange={(e) => onTemplateChange(e.target.value)}>
              <option value="">{t('campaigns.customMessage')}</option>
              {templates.map((tpl) => <option key={tpl.id} value={tpl.id}>{tpl.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">{t('campaigns.message')}</label>
            <textarea className="input" rows={6} value={message} onChange={(e) => setMessage(e.target.value)}
              placeholder={t('campaigns.messagePlaceholder')} />
            <p className="text-xs text-ink-400 mt-1">
              {t('campaigns.placeholders')} {'{name}'} {'{points}'} {'{tier}'} {'{total_spent}'} {'{last_visit}'}
            </p>
          </div>
          <div>
            <label className="label">{t('campaigns.scheduleOptional')}</label>
            <JalaliDateTimePicker value={scheduledAt} onChange={setScheduledAt} />
            <p className="text-xs text-ink-400 mt-1">{t('campaigns.scheduleHint')}</p>
          </div>
          {estimate && (
            <div className="bg-cream-50 rounded-xl p-4 border border-cream-200">
              <div className="flex items-center gap-2 mb-2">
                <Users className="w-4 h-4 text-ink-500" />
                <p className="text-sm font-medium text-ink-700">{t('campaigns.estimatedRecipients')} <span className="text-rose-500">{formatNumber(estimate.count)}</span></p>
              </div>
              {estimate.excludedConsent > 0 && (
                <p className="text-xs text-ink-500 flex items-center gap-1.5"><AlertTriangle className="w-3.5 h-3.5" /> {t('campaigns.excludedConsent2', { n: formatNumber(estimate.excludedConsent) })}</p>
              )}
            </div>
          )}
        </div>

        {/* Audience filters */}
        <div>
          <CardHeader title={t('campaigns.audienceTargeting')} subtitle={t('campaigns.combineFilters')} />
          <div className="p-4 space-y-3">
            <label className="flex items-center gap-2 text-sm font-medium text-ink-700 cursor-pointer">
              <input type="checkbox" checked={includeAll} onChange={(e) => setIncludeAll(e.target.checked)} className="w-4 h-4 accent-rose-500" />
              {t('campaigns.allRegistered')}
            </label>

            <div className={`space-y-3 pt-2 transition-opacity ${includeAll ? 'opacity-40 pointer-events-none' : ''}`}>
              <div>
                <label className="label">{t('campaigns.loyaltyTier')}</label>
                <div className="flex flex-wrap gap-2">
                  {TIERS.map((tr) => (
                    <button key={tr} onClick={() => setTiers((p) => p.includes(tr) ? p.filter((x) => x !== tr) : [...p, tr])}
                      className={`badge cursor-pointer ${tiers.includes(tr) ? 'bg-rose-500 text-white' : 'badge-tier-' + tr}`}>{t(`tier.${tr}`)}</button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">{t('campaigns.minPoints')}</label><input type="number" className="input" value={minPoints} onChange={(e) => setMinPoints(e.target.value)} /></div>
                <div><label className="label">{t('campaigns.maxPoints')}</label><input type="number" className="input" value={maxPoints} onChange={(e) => setMaxPoints(e.target.value)} /></div>
                <div><label className="label">{t('campaigns.minSpent')}</label><input type="number" className="input" value={minSpent} onChange={(e) => setMinSpent(e.target.value)} /></div>
                <div><label className="label">{t('campaigns.maxSpent')}</label><input type="number" className="input" value={maxSpent} onChange={(e) => setMaxSpent(e.target.value)} /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">{t('campaigns.treatmentCategory')}</label><input className="input" value={hasTreatment} onChange={(e) => setHasTreatment(e.target.value)} placeholder={t('campaigns.treatmentPlaceholder')} /></div>
                <div><label className="label">{t('campaigns.notVisited')}</label><input type="number" className="input" value={notVisitedDays} onChange={(e) => setNotVisitedDays(e.target.value)} /></div>
              </div>
              <div><label className="label">{t('campaigns.minVisits')}</label><input type="number" className="input" value={minVisits} onChange={(e) => setMinVisits(e.target.value)} /></div>
            </div>
            <p className="text-xs text-ink-400 pt-2 border-t border-cream-200 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 shrink-0" /> {t('campaigns.excludedNote')}
            </p>
          </div>
        </div>
      </div>
    </Modal>
  );
}
