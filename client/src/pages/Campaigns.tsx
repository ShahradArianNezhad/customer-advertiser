import { useEffect, useState, useCallback } from 'react';
import {
  MessageSquare, Plus, Send, Clock, Trash2, Eye, Users, CheckCircle2,
  AlertTriangle, Sparkles
} from 'lucide-react';
import { api, type Campaign, type Template } from '../api';
import { formatDateTime, formatNumber } from '../lib/format';
import { Card, CardHeader, Loading, EmptyState, Modal } from '../components/ui';
import { useToast } from '../toast';

export default function Campaigns() {
  const { push } = useToast();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([api.get<Campaign[]>('/campaigns'), api.get<Template[]>('/templates')])
      .then(([c, t]) => { setCampaigns(c); setTemplates(t); })
      .catch((e) => push(e.message, 'error'))
      .finally(() => setLoading(false));
  }, [push]);

  useEffect(() => { load(); }, [load]);

  const sendCampaign = async (c: Campaign) => {
    if (c.status === 'sent' || c.status === 'sending') return;
    if (c.status === 'scheduled') {
      // Send now by sending immediately.
      try {
        const res = await api.post<Campaign>(`/campaigns/${c.id}/send`);
        push(`Campaign sent to ${res.recipients?.filter((r) => r.status === 'sent').length || 0} recipients (simulated).`);
        load();
      } catch (e: any) { push(e.message, 'error'); }
      return;
    }
    try {
      const res = await api.post<Campaign>(`/campaigns/${c.id}/send`);
      const sent = res.recipients?.filter((r) => r.status === 'sent').length || 0;
      const failed = res.recipients?.filter((r) => r.status === 'failed').length || 0;
      const simulated = res.provider === 'mock';
      push(`${simulated ? 'Simulated send' : 'Campaign sent'} — ${sent} delivered, ${failed} failed.`);
      load();
    } catch (e: any) { push(e.message, 'error'); }
  };

  const deleteCampaign = async (id: number) => {
    if (!confirm('Delete this campaign and its recipient records?')) return;
    await api.del(`/campaigns/${id}`);
    push('Campaign deleted.');
    load();
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-ink-800">SMS Campaigns</h1>
          <p className="text-sm text-ink-400">Targeted promotional messaging with consent enforcement.</p>
        </div>
        <button onClick={() => setCreating(true)} className="btn-primary"><Plus className="w-4 h-4" /> New Campaign</button>
      </div>

      <Card className="overflow-hidden">
        {loading ? <Loading label="Loading campaigns…" /> :
          campaigns.length === 0 ? <EmptyState icon={<MessageSquare className="w-8 h-8" />} title="No campaigns yet" hint="Create your first SMS campaign to reach customers." /> :
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-ink-400 border-b border-cream-200 bg-cream-50/50">
                  <th className="text-left font-medium px-5 py-3">Campaign</th>
                  <th className="text-left font-medium px-5 py-3">Status</th>
                  <th className="text-center font-medium px-5 py-3">Recipients</th>
                  <th className="text-left font-medium px-5 py-3">Scheduled</th>
                  <th className="text-left font-medium px-5 py-3">Sent</th>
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
                        {simulated && c.status !== 'draft' && <span className="badge badge-draft mt-1">Simulated send</span>}
                      </td>
                      <td className="px-5 py-3"><span className={`badge badge-${c.status}`}>{c.status}</span></td>
                      <td className="px-5 py-3 text-center text-ink-600">
                        {c.status === 'sent' || c.status === 'partial' || c.status === 'failed'
                          ? (resp ? `${resp.sent || 0}/${resp.sent + (resp.failed || 0)}` : c.recipient_estimate)
                          : c.recipient_estimate}
                        {c.excluded_consent > 0 && <span className="text-xs text-ink-300 block">{c.excluded_consent} excluded (consent)</span>}
                      </td>
                      <td className="px-5 py-3 text-ink-500">{c.scheduled_at ? formatDateTime(c.scheduled_at) : '—'}</td>
                      <td className="px-5 py-3 text-ink-500">{c.sent_at ? formatDateTime(c.sent_at) : '—'}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {(c.status === 'draft' || c.status === 'scheduled') && (
                            <button onClick={() => sendCampaign(c)} className="btn-primary py-1.5 px-3 text-xs">
                              <Send className="w-3.5 h-3.5" /> Send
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
    const t = templates.find((t) => String(t.id) === id);
    if (t) setMessage(t.content);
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
      push('Campaign created.');
      onCreated();
      onClose();
    } catch (e: any) { push(e.message, 'error'); }
    finally { setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title="New SMS Campaign" size="xl"
      footer={<>
        <button onClick={onClose} className="btn-secondary">Cancel</button>
        <button onClick={doEstimate} disabled={estimating} className="btn-secondary"><Eye className="w-4 h-4" /> Estimate Recipients</button>
        <button onClick={save} disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Save Campaign'}</button>
      </>}>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: message editor */}
        <div className="space-y-4">
          <div>
            <label className="label">Campaign Name</label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. December Promo" />
          </div>
          <div>
            <label className="label">Template (optional)</label>
            <select className="input" value={templateId} onChange={(e) => onTemplateChange(e.target.value)}>
              <option value="">— Custom message —</option>
              {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Message</label>
            <textarea className="input" rows={6} value={message} onChange={(e) => setMessage(e.target.value)}
              placeholder="Hello {name}! You currently have {points} loyalty points..." />
            <p className="text-xs text-ink-400 mt-1">
              Placeholders: {'{name}'} {'{points}'} {'{tier}'} {'{total_spent}'} {'{last_visit}'}
            </p>
          </div>
          <div>
            <label className="label">Schedule (optional)</label>
            <input type="datetime-local" className="input" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
            <p className="text-xs text-ink-400 mt-1">Leave empty to send immediately after creation.</p>
          </div>
          {estimate && (
            <div className="bg-cream-50 rounded-xl p-4 border border-cream-200">
              <div className="flex items-center gap-2 mb-2">
                <Users className="w-4 h-4 text-ink-500" />
                <p className="text-sm font-medium text-ink-700">Estimated Recipients: <span className="text-rose-500">{formatNumber(estimate.count)}</span></p>
              </div>
              {estimate.excludedConsent > 0 && (
                <p className="text-xs text-ink-500 flex items-center gap-1.5"><AlertTriangle className="w-3.5 h-3.5" /> {estimate.excludedConsent} customers excluded (no consent / opted out)</p>
              )}
            </div>
          )}
        </div>

        {/* Right: audience filters */}
        <div>
          <CardHeader title="Audience Targeting" subtitle="Combine filters to reach the right customers" />
          <div className="p-4 space-y-3">
            <label className="flex items-center gap-2 text-sm font-medium text-ink-700 cursor-pointer">
              <input type="checkbox" checked={includeAll} onChange={(e) => setIncludeAll(e.target.checked)} className="w-4 h-4 accent-rose-500" />
              All registered customers (with SMS consent)
            </label>

            <div className={`space-y-3 pt-2 transition-opacity ${includeAll ? 'opacity-40 pointer-events-none' : ''}`}>
              <div>
                <label className="label">Loyalty Tier</label>
                <div className="flex flex-wrap gap-2">
                  {['Standard', 'Silver', 'Gold', 'VIP'].map((t) => (
                    <button key={t} onClick={() => setTiers((p) => p.includes(t) ? p.filter((x) => x !== t) : [...p, t])}
                      className={`badge cursor-pointer ${tiers.includes(t) ? 'bg-rose-500 text-white' : 'badge-tier-' + t}`}>{t}</button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Min Points</label><input type="number" className="input" value={minPoints} onChange={(e) => setMinPoints(e.target.value)} /></div>
                <div><label className="label">Max Points</label><input type="number" className="input" value={maxPoints} onChange={(e) => setMaxPoints(e.target.value)} /></div>
                <div><label className="label">Min Spent (Toman)</label><input type="number" className="input" value={minSpent} onChange={(e) => setMinSpent(e.target.value)} /></div>
                <div><label className="label">Max Spent (Toman)</label><input type="number" className="input" value={maxSpent} onChange={(e) => setMaxSpent(e.target.value)} /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Treatment / Category</label><input className="input" value={hasTreatment} onChange={(e) => setHasTreatment(e.target.value)} placeholder="e.g. Botox" /></div>
                <div><label className="label">Not Visited (Days)</label><input type="number" className="input" value={notVisitedDays} onChange={(e) => setNotVisitedDays(e.target.value)} /></div>
              </div>
              <div><label className="label">Min Visits</label><input type="number" className="input" value={minVisits} onChange={(e) => setMinVisits(e.target.value)} /></div>
            </div>
            <p className="text-xs text-ink-400 pt-2 border-t border-cream-200 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> Customers without consent or who opted out are always excluded.
            </p>
          </div>
        </div>
      </div>
    </Modal>
  );
}
