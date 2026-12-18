import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowRight, Phone, Mail, Calendar, Plus, Pencil, Trash2, Wallet,
  Crown, MessageSquare, StickyNote, Clock, TrendingUp, MinusCircle, PlusCircle, Gem
} from 'lucide-react';
import { api, type CustomerDetail as Detail } from '../api';
import { formatCurrency, formatDate, formatDateTime, formatNumber, daysSince } from '../lib/format';
import { Card, CardHeader, Loading, EmptyState, TierBadge, Modal } from '../components/ui';
import { JalaliDatePicker } from '../components/JalaliDatePicker';
import { useToast } from '../toast';
import { useSettings } from './useSettings';
import { t, tierLabel } from '../i18n';

type Tab = 'overview' | 'treatments' | 'payments' | 'loyalty' | 'campaigns' | 'notes';

function tTx(tx: { type: string; reason?: string | null }): string {
  const base = t(`loyalty.${tx.type}`);
  const mapped = base === `loyalty.${tx.type}` ? tx.type : base;
  return tx.reason ? `${mapped} · ${tx.reason}` : mapped;
}

export default function CustomerDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { settings } = useSettings();
  const currency = settings.currency || 'Toman';
  const tomanToRial = settings.toman_to_rial || '10';
  const { push } = useToast();

  const [data, setData] = useState<Detail | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('overview');

  // modals
  const [editProfile, setEditProfile] = useState(false);
  const [addTreatment, setAddTreatment] = useState(false);
  const [adjustPoints, setAdjustPoints] = useState(false);

  const load = () => {
    setLoading(true);
    api.get<Detail>(`/customers/${id}`)
      .then(setData)
      .catch((e) => push(e.message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [id]);

  if (loading || !data) {
    return <Card><Loading label={t('common.loading')} /></Card>;
  }

  const { customer, stats, treatments, payments, loyalty } = data;

  const tabs: { key: Tab; label: string }[] = [
    { key: 'overview', label: t('detail.tabs.overview') },
    { key: 'treatments', label: `${t('detail.tabs.treatments')} (${formatNumber(treatments.length)})` },
    { key: 'payments', label: `${t('detail.tabs.payments')} (${formatNumber(payments.length)})` },
    { key: 'loyalty', label: t('detail.tabs.loyalty') },
    { key: 'campaigns', label: `${t('detail.tabs.campaigns')} (${formatNumber(data.campaigns.length)})` },
    { key: 'notes', label: t('detail.tabs.notes') },
  ];

  const methodLabel = (m?: string | null) => (m ? (t(`method.${m}`) === `method.${m}` ? m : t(`method.${m}`)) : '—');
  const statusLabel = customer.status === 'active' ? t('customers.active') : t('customers.inactive');

  return (
    <div className="space-y-5 animate-fade-in">
      <button onClick={() => navigate('/customers')} className="flex items-center gap-1.5 text-sm text-ink-400 hover:text-rose-500">
        <ArrowRight className="w-4 h-4" /> {t('detail.back')}
      </button>

      {/* Profile header */}
      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-rose-100 flex items-center justify-center text-rose-600 font-semibold text-xl shrink-0">
              {customer.full_name.trim().charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-semibold text-ink-800">{customer.full_name}</h1>
                <TierBadge tier={stats.tier} />
                <span className={`badge ${customer.status === 'active' ? 'badge-active' : 'badge-inactive'}`}>{statusLabel}</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 mt-2 text-sm text-ink-400">
                <span className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" /> <span dir="ltr">{customer.phone}</span></span>
                {customer.email && <span className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" /> <span dir="ltr">{customer.email}</span></span>}
                <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> {t('detail.registered')} {formatDate(customer.registration_date)}</span>
                <span className={`badge ${customer.opt_out ? 'badge-failed' : customer.consent_sms ? 'badge-active' : 'badge-inactive'}`}>
                  {customer.opt_out ? t('misc.optedOutShort') : customer.consent_sms ? t('misc.smsConsentedShort') : t('misc.noConsentShort')}
                </span>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setEditProfile(true)} className="btn-secondary"><Pencil className="w-4 h-4" /> {t('common.edit')}</button>
            {customer.status === 'active' ? (
              <button
                onClick={async () => { await api.put(`/customers/${id}`, { status: 'inactive' }); push(t('toast.customerInactive')); load(); }}
                className="btn-secondary"
              >{t('detail.markInactive')}</button>
            ) : (
              <button
                onClick={async () => { await api.put(`/customers/${id}`, { status: 'active' }); push(t('toast.customerActive')); load(); }}
                className="btn-primary"
              >{t('detail.markActive')}</button>
            )}
          </div>
        </div>

        {/* Stat strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6 pt-6 border-t border-cream-200">
          <StatBox icon={Wallet} label={t('detail.totalSpent')} value={formatCurrency(stats.totalSpent, currency, tomanToRial)} />
          <StatBox icon={Crown} label={t('detail.points')} value={`${formatNumber(stats.balance)} ${t('dashboard.pts')}`} accent />
          <StatBox icon={TrendingUp} label={t('detail.visits')} value={formatNumber(stats.visitCount)} />
          <StatBox icon={Clock} label={t('detail.lastVisit')} value={stats.lastVisit ? daysSince(stats.lastVisit) : t('detail.never')} />
        </div>
      </Card>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-cream-200 overflow-x-auto">
        {tabs.map((tb) => (
          <button
            key={tb.key}
            onClick={() => setTab(tb.key)}
            className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors -mb-px ${
              tab === tb.key ? 'border-rose-500 text-rose-500' : 'border-transparent text-ink-400 hover:text-ink-600'
            }`}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader title={t('detail.spendingSummary')} />
            <div className="p-5 space-y-3 text-sm">
              <Row label={t('detail.totalSpent')} value={formatCurrency(stats.totalSpent, currency, tomanToRial)} />
              <Row label={t('detail.visitsTreatments')} value={formatNumber(stats.visitCount)} />
              <Row label={t('detail.avgPerVisit')} value={formatCurrency(stats.avgPerVisit, currency, tomanToRial)} />
              <Row label={t('detail.firstVisit')} value={formatDate(stats.firstVisit)} />
              <Row label={t('detail.mostRecentVisit')} value={formatDate(stats.lastVisit)} />
              <Row label={t('detail.daysSinceLastVisit')} value={stats.daysSinceLast != null ? `${formatNumber(stats.daysSinceLast)} ${t('misc.days')}` : '—'} />
              <Row label={t('detail.distinctTreatments')} value={formatNumber(stats.distinctTreatments)} />
              <Row label={t('detail.availablePoints')} value={`${formatNumber(stats.balance)} ${t('dashboard.pts')}`} />
            </div>
          </Card>
          <Card>
            <CardHeader title={t('detail.loyaltyTier')} subtitle={loyalty.nextTier ? t('detail.next') + ' ' + tierLabel(loyalty.nextTier.name) : t('detail.highestTier')}
              action={<button onClick={() => setAdjustPoints(true)} className="btn-secondary"><Gem className="w-4 h-4" /> {t('detail.adjustPoints')}</button>} />
            <div className="p-5">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-xl bg-rose-50 flex items-center justify-center text-rose-500">
                  <Crown className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-2xl font-semibold text-ink-800">{formatNumber(stats.balance)} <span className="text-sm font-normal text-ink-400">{t('detail.points')}</span></p>
                  <p className="text-sm text-ink-500">{t('detail.tierMember', { tier: tierLabel(stats.tier) })}</p>
                </div>
              </div>
              {loyalty.progress && (
                <div>
                  <div className="flex justify-between text-xs text-ink-400 mb-1.5">
                    <span>{tierLabel(loyalty.progress.nextTier)}</span>
                    <span>{formatNumber(loyalty.progress.currentValue)} / {formatNumber(loyalty.progress.target)}</span>
                  </div>
                  <div className="h-2.5 bg-cream-200 rounded-full overflow-hidden">
                    <div className="h-full bg-rose-400 rounded-full transition-all" style={{ width: `${loyalty.progress.percent}%` }} />
                  </div>
                  {loyalty.progress.remaining > 0 && (
                    <p className="text-xs text-ink-400 mt-2">{t('dashboard.remainingToNext', { n: formatNumber(loyalty.progress.remaining) })}</p>
                  )}
                </div>
              )}
            </div>
          </Card>
        </div>
      )}

      {tab === 'treatments' && (
        <Card>
          <CardHeader title={t('detail.treatmentHistory')} subtitle={t('detail.chronological')}
            action={<button onClick={() => setAddTreatment(true)} className="btn-primary"><Plus className="w-4 h-4" /> {t('detail.addTreatment')}</button>} />
          <div className="divide-y divide-cream-200">
            {treatments.length === 0 ? (
              <EmptyState icon={<Plus className="w-8 h-8" />} title={t('detail.noTreatments')} hint={t('detail.addFirstTreatment')} />
            ) : treatments.map((tr) => (
              <div key={tr.id} className="flex items-start gap-4 p-4">
                <div className="w-10 h-10 rounded-lg bg-cream-100 flex items-center justify-center text-ink-500 shrink-0">
                  <PlusCircle className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-ink-700">{tr.name}</p>
                    <span className="text-sm font-medium text-ink-600">{formatCurrency(tr.amount_paid, currency, tomanToRial)}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-xs text-ink-400">
                    <span className="badge badge-tier-Standard">{tr.category}</span>
                    <span>{formatDate(tr.date_performed)}</span>
                    {tr.specialist && <span>{t('detail.by')} {tr.specialist}</span>}
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {(['before', 'after'] as const).map(slot => <PhotoSlot key={slot} id={tr.id} slot={slot} exists={!!tr[`${slot}_photo`]}
                      onSaved={() => setData(prev => prev && ({ ...prev, treatments: prev.treatments.map(item =>
                        item.id === tr.id ? { ...item, [`${slot}_photo`]: 1 } : item) }))} />)}
                  </div>
                  {tr.notes && <p className="text-xs text-ink-500 mt-2 italic">{tr.notes}</p>}
                </div>
                <div className="flex gap-1 shrink-0">
                  <button onClick={() => setAddTreatment(true)} className="text-ink-300 hover:text-rose-500 p-1"><Pencil className="w-3.5 h-3.5" /></button>
                  <button
                    onClick={async () => {
                      if (!confirm(t('confirm.deleteTreatment'))) return;
                      await api.del(`/customers/treatments/${tr.id}`);
                      push(t('toast.treatmentDeleted')); load();
                    }}
                    className="text-ink-300 hover:text-red-500 p-1"
                  ><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === 'payments' && (
        <Card>
          <CardHeader title={t('detail.payments')} />
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[560px] md:min-w-0">
              <thead>
                <tr className="text-xs text-ink-400 border-b border-cream-200 bg-cream-50/50">
                  <th className="text-start font-medium px-5 py-2.5">{t('detail.date')}</th>
                  <th className="text-start font-medium px-5 py-2.5">{t('detail.description')}</th>
                  <th className="text-start font-medium px-5 py-2.5">{t('detail.method')}</th>
                  <th className="text-end font-medium px-5 py-2.5">{t('detail.amount')}</th>
                  <th className="px-5 py-2.5"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200">
                {payments.length === 0 ? (
                  <tr><td colSpan={5}><EmptyState icon={<Wallet className="w-8 h-8" />} title={t('detail.noPayments')} /></td></tr>
                ) : payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-3 text-ink-500">{formatDateTime(p.created_at)}</td>
                    <td className="px-5 py-3 text-ink-700">
                      {p.description}
                      {p.type === 'refund' && <span className="badge badge-failed ms-2">{t('detail.refund')}</span>}
                    </td>
                    <td className="px-5 py-3 text-ink-500">{methodLabel(p.method)}</td>
                    <td className={`px-5 py-3 text-end font-medium ${p.type === 'refund' ? 'text-red-500' : 'text-ink-700'}`}>
                      {p.type === 'refund' ? '-' : ''}{formatCurrency(p.amount, currency, tomanToRial)}
                    </td>
                    <td className="px-5 py-3 text-end">
                      {p.type === 'payment' && (
                        <button
                          onClick={async () => {
                            const amt = prompt(t('confirm.refundAmount'), String(p.amount)) || '0';
                            const reason = prompt(t('confirm.refundReason')) || t('confirm.refundDefault');
                            await api.post(`/customers/payments/${p.id}/refund`, { amount: Number(amt), reason });
                            push(t('toast.paymentRefunded')); load();
                          }}
                          className="text-rose-500 hover:underline text-xs"
                        >{t('detail.refund')}</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'loyalty' && (
        <Card>
          <CardHeader title={t('detail.loyaltyPoints')}
            action={<button onClick={() => setAdjustPoints(true)} className="btn-primary"><Gem className="w-4 h-4" /> {t('detail.adjustPoints')}</button>} />
          <div className="divide-y divide-cream-200">
            {loyalty.transactions.length === 0 ? (
              <EmptyState icon={<Crown className="w-8 h-8" />} title={t('detail.noLoyaltyTx')} hint={t('detail.pointsAppear')} />
            ) : loyalty.transactions.map((tx) => (
              <div key={tx.id} className="flex items-center gap-4 p-4">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                  tx.amount >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-500'
                }`}>
                  {tx.amount >= 0 ? <PlusCircle className="w-5 h-5" /> : <MinusCircle className="w-5 h-5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-ink-700">{tTx(tx)}</p>
                    <span className={`font-medium ${tx.amount >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                      {tx.amount >= 0 ? '+' : ''}{formatNumber(tx.amount)} {t('dashboard.pts')}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-ink-400">
                    <span>{formatDateTime(tx.created_at)}</span>
                    <span>{t('detail.balance')}: {formatNumber(tx.balance_after)}</span>
                    {tx.expires_at && <span>{t('detail.expires')}: {formatDate(tx.expires_at)}</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === 'campaigns' && (
        <Card>
          <CardHeader title={t('detail.smsHistory')} />
          <div className="divide-y divide-cream-200">
            {data.campaigns.length === 0 ? (
              <EmptyState icon={<MessageSquare className="w-8 h-8" />} title={t('detail.notInCampaigns')} hint={t('detail.notReceivedSms')} />
            ) : data.campaigns.map((c: any) => (
              <div key={c.id} className="flex items-center justify-between gap-4 p-4">
                <div className="min-w-0">
                  <p className="font-medium text-ink-700">{c.name}</p>
                  <p className="text-xs text-ink-400">{formatDateTime(c.sent_at || c.created_at)}</p>
                </div>
                <span className={`badge badge-${c.status}`}>{t(`status.${c.status}`)}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === 'notes' && (
        <Card>
          <CardHeader title={t('detail.notes')} subtitle={t('detail.notesHint')} />
          <div className="p-5">
            <div className="flex gap-3">
              <StickyNote className="w-5 h-5 text-ink-300 mt-0.5 shrink-0" />
              <p className="text-sm text-ink-600 whitespace-pre-wrap">{customer.notes || t('detail.noNotes')}</p>
            </div>
            {customer.notes && (
              <button
                onClick={async () => {
                  const notes = prompt(t('detail.editNotes'), customer.notes);
                  if (notes != null) { await api.put(`/customers/${id}`, { notes }); push(t('toast.notesUpdated')); load(); }
                }}
                className="btn-secondary mt-4"
              ><Pencil className="w-4 h-4" /> {t('detail.editNotes')}</button>
            )}
          </div>
        </Card>
      )}

      {/* Edit profile modal */}
      <EditProfileModal open={editProfile} onClose={() => setEditProfile(false)} customer={customer} onSaved={load} />
      {/* Add/Edit treatment modal */}
      <TreatmentModal open={addTreatment} onClose={() => setAddTreatment(false)} customerId={Number(id)} onSaved={load} />
      {/* Adjust points modal */}
      <AdjustPointsModal open={adjustPoints} onClose={() => setAdjustPoints(false)} customerId={Number(id)} onSaved={load} />
    </div>
  );
}

function StatBox({ icon: Icon, label, value, accent }: { icon: any; label: string; value: string; accent?: boolean }) {
  return (
    <div className="bg-cream-50 rounded-xl p-3">
      <div className="flex items-center gap-1.5 text-xs text-ink-400">
        <Icon className="w-3.5 h-3.5" /> {label}
      </div>
      <p className={`text-lg font-semibold mt-1 ${accent ? 'text-amber-600' : 'text-ink-800'}`}>{value}</p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between items-center py-2 border-b border-cream-200 last:border-0">
      <span className="text-ink-400">{label}</span>
      <span className="font-medium text-ink-700">{value}</span>
    </div>
  );
}

function EditProfileModal({ open, onClose, customer, onSaved }: {
  open: boolean; onClose: () => void; customer: any; onSaved: () => void;
}) {
  const { push } = useToast();
  const [form, setForm] = useState(customer);
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (open) setForm(customer); }, [open, customer]);

  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      // Send only the editable fields (not the whole customer record with
      // id/timestamps), and normalize empty optional fields to empty strings.
      const payload = {
        full_name: (form.full_name || '').trim(),
        phone: (form.phone || '').trim(),
        email: form.email || '',
        date_of_birth: form.date_of_birth || '',
        status: form.status,
        consent_sms: !!form.consent_sms,
        opt_out: !!form.opt_out,
        notes: form.notes || ''
      };
      await api.put(`/customers/${customer.id}`, payload);
      push(t('toast.customerUpdated')); onSaved(); onClose();
    } catch (e: any) {
      push(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t('detail.editCustomer')} size="md"
      footer={<><button onClick={onClose} className="btn-secondary">{t('common.cancel')}</button><button onClick={save} disabled={saving} className="btn-primary">{saving ? t('common.loading') : t('detail.saveChanges')}</button></>}>
      <div className="space-y-4">
        <div><label className="label">{t('customers.fullName')}</label><input className="input" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></div>
        <div><label className="label">{t('customers.phoneNumber')}</label><input className="input" dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
        <div><label className="label">ایمیل</label><input className="input" dir="ltr" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
        <div>
          <label className="label">{t('detail.dateOfBirth')}</label>
          <JalaliDatePicker value={form.date_of_birth || ''} onChange={(iso) => setForm({ ...form, date_of_birth: iso })} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">{t('detail.status')}</label>
            <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="active">{t('customers.active')}</option><option value="inactive">{t('customers.inactive')}</option>
            </select>
          </div>
          <div><label className="label">{t('detail.smsConsent')}</label>
            <select className="input" value={form.consent_sms ? '1' : '0'} onChange={(e) => setForm({ ...form, consent_sms: e.target.value === '1' })}>
              <option value="1">{t('detail.consented')}</option><option value="0">{t('detail.notConsented')}</option>
            </select>
          </div>
        </div>
        <div>
          <label className="label">{t('detail.optOut')}</label>
          <label className="flex items-center gap-2 text-sm text-ink-600 cursor-pointer">
            <input type="checkbox" checked={!!form.opt_out} onChange={(e) => setForm({ ...form, opt_out: e.target.checked })} className="w-4 h-4 accent-rose-500" />
            {t('detail.optedOut')}
          </label>
        </div>
        <div><label className="label">{t('detail.notes')}</label><textarea className="input" rows={3} value={form.notes || ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
      </div>
    </Modal>
  );
}

function TreatmentModal({ open, onClose, customerId, onSaved }: {
  open: boolean; onClose: () => void; customerId: number; onSaved: () => void;
}) {
  const { push } = useToast();
  const treatmentOptions = [
    'بوتاکس',
    'میکرودرم',
    'ابرژن',
    'میکرونیدلینگ',
    'مزوتراپی مو',
    'مزوتراپی صورت',
    'فیلر',
    'کانتورینگ کامل',
    'لیزر',
    'نخ',
    'مزو ژل',
    'مزو دور چشم',
    'مزو بوتاکس',
    'تجویز دارو',
  ];
  const empty = () => ({ name: '', category: '', date_performed: new Date().toISOString().slice(0, 10), amount_paid: '', specialist: '', notes: '' });
  const [form, setForm] = useState(empty());

  useEffect(() => { if (open) setForm(empty()); }, [open]);

  const save = async () => {
    try {
      await api.post(`/customers/${customerId}/treatments`, { ...form, amount_paid: Number(form.amount_paid) || 0 });
      push(t('toast.treatmentAdded')); onSaved(); onClose();
    } catch (e: any) { push(e.message, 'error'); }
  };

  return (
    <Modal open={open} onClose={onClose} title={t('detail.addTreatment')} size="md"
      footer={<><button onClick={onClose} className="btn-secondary">{t('common.cancel')}</button><button onClick={save} className="btn-primary">{t('detail.addTreatment')}</button></>}>
      <div className="space-y-4">
        <div>
          <label className="label">{t('detail.treatmentName')}</label>
          <select className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus>
            <option value="" disabled>انتخاب درمان</option>
            {treatmentOptions.map((treatment) => <option key={treatment} value={treatment}>{treatment}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">{t('detail.category')}</label><input className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder={t('common.optional')} /></div>
          <div>
            <label className="label">{t('detail.datePerformed')}</label>
            <JalaliDatePicker value={form.date_performed} onChange={(iso) => setForm({ ...form, date_performed: iso })} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">{t('detail.amountPaid')}</label><input type="number" className="input" value={form.amount_paid} onChange={(e) => setForm({ ...form, amount_paid: e.target.value })} placeholder="0" /></div>
          <div><label className="label">{t('detail.specialist')}</label><input className="input" value={form.specialist} onChange={(e) => setForm({ ...form, specialist: e.target.value })} placeholder={t('common.optional')} /></div>
        </div>
        <div><label className="label">{t('detail.notesField')}</label><textarea className="input" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
      </div>
    </Modal>
  );
}

function AdjustPointsModal({ open, onClose, customerId, onSaved }: {
  open: boolean; onClose: () => void; customerId: number; onSaved: () => void;
}) {
  const { push } = useToast();
  const [type, setType] = useState<'add' | 'deduct'>('add');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => { if (open) { setType('add'); setAmount(''); setReason(''); } }, [open]);

  const save = async () => {
    if (!amount || Number(amount) <= 0) return;
    try {
      await api.post(`/customers/${customerId}/loyalty`, { type, amount: Number(amount), reason });
      push(t('toast.pointsAdjusted')); onSaved(); onClose();
    } catch (e: any) { push(e.message, 'error'); }
  };

  return (
    <Modal open={open} onClose={onClose} title={t('detail.adjustLoyaltyTitle')} size="sm"
      footer={<><button onClick={onClose} className="btn-secondary">{t('common.cancel')}</button><button onClick={save} className="btn-primary">{t('common.apply')}</button></>}>
      <div className="space-y-4">
        <div>
          <label className="label">{t('detail.type')}</label>
          <div className="flex gap-2">
            <button onClick={() => setType('add')} className={`flex-1 py-2 rounded-xl text-sm font-medium border ${type === 'add' ? 'bg-emerald-50 border-emerald-300 text-emerald-600' : 'border-cream-300 text-ink-500'}`}>+ {t('detail.addPoints')}</button>
            <button onClick={() => setType('deduct')} className={`flex-1 py-2 rounded-xl text-sm font-medium border ${type === 'deduct' ? 'bg-red-50 border-red-300 text-red-600' : 'border-cream-300 text-ink-500'}`}>− {t('detail.deduct')}</button>
          </div>
        </div>
        <div><label className="label">{t('detail.amountLabel')}</label><input type="number" className="input" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" autoFocus /></div>
        <div><label className="label">{t('detail.reason')}</label><input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('detail.reasonExample')} /></div>
      </div>
    </Modal>
  );
}

function PhotoSlot({ id, slot, exists, onSaved }: { id: number; slot: 'before' | 'after'; exists: boolean; onSaved: () => void }) {
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const path = `/api/customers/treatments/${id}/photos/${slot}`;
  const title = t(`photo.${slot}`);
  async function upload(file: File) {
    setError('');
    if (file.size > 10 * 1024 * 1024 || !['image/jpeg', 'image/png'].includes(file.type)) {
      setError(t('photo.formats')); return;
    }
    setBusy(true);
    try {
      const res = await fetch(path, { method: 'PUT', body: file, credentials: 'include' });
      if (!res.ok) throw new Error();
      setRevision(v => v + 1);
      onSaved();
    } catch { setError(t('photo.failed')); }
    finally { setBusy(false); }
  }
  return <div className="rounded-lg border border-dashed p-3 text-xs space-y-2">
    <strong>{title}</strong>
    {(exists || revision > 0) && <a href={path} target="_blank" rel="noreferrer"><img loading="lazy" src={`${path}?v=${revision}`} alt={title} className="mt-2 h-32 w-full object-contain" /></a>}
    <label className="btn-secondary cursor-pointer relative focus-within:ring-2">
      {t(busy ? 'photo.busy' : exists || revision ? 'photo.replace' : 'photo.upload')}
      <input className="sr-only" aria-label={title} type="file" accept="image/jpeg,image/png" disabled={busy} onChange={e => {
        const file = e.target.files?.[0]; e.target.value = ''; if (file) void upload(file);
      }} />
    </label>
    <p className="text-ink-400">{t('photo.formats')}</p>
    {error && <p role="alert" className="text-red-600">{error}</p>}
  </div>;
}
