import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft, Phone, Mail, Calendar, Plus, Pencil, Trash2, Wallet,
  Gem, Crown, MessageSquare, StickyNote, Clock, TrendingUp, MinusCircle, PlusCircle
} from 'lucide-react';
import { api, type CustomerDetail as Detail } from '../api';
import { formatCurrency, formatDate, formatDateTime, formatNumber, daysSince } from '../lib/format';
import { Card, CardHeader, Loading, EmptyState, TierBadge, Modal } from '../components/ui';
import { useToast } from '../toast';
import { useSettings } from './settings';

type Tab = 'overview' | 'treatments' | 'payments' | 'loyalty' | 'campaigns' | 'notes';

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
    return <Card><Loading label="Loading customer…" /></Card>;
  }

  const { customer, stats, treatments, payments, loyalty } = data;

  const tabs: { key: Tab; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'treatments', label: `Treatments (${treatments.length})` },
    { key: 'payments', label: `Payments (${payments.length})` },
    { key: 'loyalty', label: 'Loyalty' },
    { key: 'campaigns', label: `SMS History (${data.campaigns.length})` },
    { key: 'notes', label: 'Notes' },
  ];

  return (
    <div className="space-y-5 animate-fade-in">
      <button onClick={() => navigate('/customers')} className="flex items-center gap-1.5 text-sm text-ink-400 hover:text-rose-500">
        <ArrowLeft className="w-4 h-4" /> Back to Customers
      </button>

      {/* Profile header */}
      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-rose-100 flex items-center justify-center text-rose-600 font-semibold text-xl shrink-0">
              {customer.full_name.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-semibold text-ink-800">{customer.full_name}</h1>
                <TierBadge tier={stats.tier} />
                <span className={`badge ${customer.status === 'active' ? 'badge-active' : 'badge-inactive'}`}>{customer.status}</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 mt-2 text-sm text-ink-400">
                <span className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" /> {customer.phone}</span>
                {customer.email && <span className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" /> {customer.email}</span>}
                <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Registered {formatDate(customer.registration_date)}</span>
                <span className={`badge ${customer.opt_out ? 'badge-failed' : customer.consent_sms ? 'badge-active' : 'badge-inactive'}`}>
                  {customer.opt_out ? 'Opted out' : customer.consent_sms ? 'SMS Consented' : 'No SMS consent'}
                </span>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setEditProfile(true)} className="btn-secondary"><Pencil className="w-4 h-4" /> Edit</button>
            {customer.status === 'active' ? (
              <button
                onClick={async () => { await api.put(`/customers/${id}`, { status: 'inactive' }); push('Customer marked inactive.'); load(); }}
                className="btn-secondary"
              >Mark Inactive</button>
            ) : (
              <button
                onClick={async () => { await api.put(`/customers/${id}`, { status: 'active' }); push('Customer marked active.'); load(); }}
                className="btn-primary"
              >Mark Active</button>
            )}
          </div>
        </div>

        {/* Stat strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6 pt-6 border-t border-cream-200">
          <StatBox icon={Wallet} label="Total Spent" value={formatCurrency(stats.totalSpent, currency, tomanToRial)} />
          <StatBox icon={Crown} label="Points" value={`${formatNumber(stats.balance)} pts`} accent />
          <StatBox icon={TrendingUp} label="Visits" value={`${stats.visitCount}`} />
          <StatBox icon={Clock} label="Last Visit" value={stats.lastVisit ? daysSince(stats.lastVisit) : 'Never'} />
        </div>
      </Card>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-cream-200 overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors -mb-px ${
              tab === t.key ? 'border-rose-500 text-rose-500' : 'border-transparent text-ink-400 hover:text-ink-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader title="Spending Summary" />
            <div className="p-5 space-y-3 text-sm">
              <Row label="Total Spent" value={formatCurrency(stats.totalSpent, currency, tomanToRial)} />
              <Row label="Visits / Treatments" value={`${stats.visitCount}`} />
              <Row label="Average per Visit" value={formatCurrency(stats.avgPerVisit, currency, tomanToRial)} />
              <Row label="First Visit" value={formatDate(stats.firstVisit)} />
              <Row label="Most Recent Visit" value={formatDate(stats.lastVisit)} />
              <Row label="Days Since Last Visit" value={stats.daysSinceLast != null ? `${stats.daysSinceLast} days` : '—'} />
              <Row label="Distinct Treatments" value={`${stats.distinctTreatments}`} />
              <Row label="Available Points" value={`${formatNumber(stats.balance)} pts`} />
            </div>
          </Card>
          <Card>
            <CardHeader title="Loyalty Tier" subtitle={loyalty.nextTier ? `Next: ${loyalty.nextTier.name}` : 'Highest tier reached'}
              action={<button onClick={() => setAdjustPoints(true)} className="btn-secondary"><Gem className="w-4 h-4" /> Adjust Points</button>} />
            <div className="p-5">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-xl bg-rose-50 flex items-center justify-center text-rose-500">
                  <Crown className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-2xl font-semibold text-ink-800">{stats.balance} <span className="text-sm font-normal text-ink-400">points</span></p>
                  <p className="text-sm text-ink-500">{stats.tier} tier member</p>
                </div>
              </div>
              {loyalty.progress && (
                <div>
                  <div className="flex justify-between text-xs text-ink-400 mb-1.5">
                    <span>{loyalty.progress.nextTier}</span>
                    <span>{formatNumber(loyalty.progress.currentValue)} / {formatNumber(loyalty.progress.target)}</span>
                  </div>
                  <div className="h-2.5 bg-cream-200 rounded-full overflow-hidden">
                    <div className="h-full bg-rose-400 rounded-full transition-all" style={{ width: `${loyalty.progress.percent}%` }} />
                  </div>
                  {loyalty.progress.remaining > 0 && (
                    <p className="text-xs text-ink-400 mt-2">{formatNumber(loyalty.progress.remaining)} more to reach {loyalty.progress.nextTier}</p>
                  )}
                </div>
              )}
            </div>
          </Card>
        </div>
      )}

      {tab === 'treatments' && (
        <Card>
          <CardHeader title="Treatment & Surgery History" subtitle="Chronological order"
            action={<button onClick={() => setAddTreatment(true)} className="btn-primary"><Plus className="w-4 h-4" /> Add Treatment</button>} />
          <div className="divide-y divide-cream-200">
            {treatments.length === 0 ? (
              <EmptyState icon={<Plus className="w-8 h-8" />} title="No treatments yet" hint="Add the customer's first treatment." />
            ) : treatments.map((t) => (
              <div key={t.id} className="flex items-start gap-4 p-4">
                <div className="w-10 h-10 rounded-lg bg-cream-100 flex items-center justify-center text-ink-500 shrink-0">
                  <PlusCircle className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-ink-700">{t.name}</p>
                    <span className="text-sm font-medium text-ink-600">{formatCurrency(t.amount_paid, currency, tomanToRial)}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-xs text-ink-400">
                    <span className="badge badge-tier-Standard">{t.category}</span>
                    <span>{formatDate(t.date_performed)}</span>
                    {t.specialist && <span>By {t.specialist}</span>}
                  </div>
                  {t.notes && <p className="text-xs text-ink-500 mt-2 italic">{t.notes}</p>}
                </div>
                <div className="flex gap-1 shrink-0">
                  <button onClick={() => setAddTreatment(true)} className="text-ink-300 hover:text-rose-500 p-1"><Pencil className="w-3.5 h-3.5" /></button>
                  <button
                    onClick={async () => {
                      if (!confirm('Delete this treatment? Its payment and spending will be removed.')) return;
                      await api.del(`/customers/treatments/${t.id}`);
                      push('Treatment deleted.'); load();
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
          <CardHeader title="Payments & Spending" />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-ink-400 border-b border-cream-200 bg-cream-50/50">
                  <th className="text-left font-medium px-5 py-2.5">Date</th>
                  <th className="text-left font-medium px-5 py-2.5">Description</th>
                  <th className="text-left font-medium px-5 py-2.5">Method</th>
                  <th className="text-right font-medium px-5 py-2.5">Amount</th>
                  <th className="px-5 py-2.5"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200">
                {payments.length === 0 ? (
                  <tr><td colSpan={5}><EmptyState icon={<Wallet className="w-8 h-8" />} title="No payments recorded" /></td></tr>
                ) : payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-3 text-ink-500">{formatDateTime(p.created_at)}</td>
                    <td className="px-5 py-3 text-ink-700">
                      {p.description}
                      {p.type === 'refund' && <span className="badge badge-failed ml-2">Refund</span>}
                    </td>
                    <td className="px-5 py-3 text-ink-500">{p.method}</td>
                    <td className={`px-5 py-3 text-right font-medium ${p.type === 'refund' ? 'text-red-500' : 'text-ink-700'}`}>
                      {p.type === 'refund' ? '-' : ''}{formatCurrency(p.amount, currency, tomanToRial)}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {p.type === 'payment' && (
                        <button
                          onClick={async () => {
                            const amt = prompt('Refund amount (Toman):', String(p.amount)) || '0';
                            const reason = prompt('Refund reason:') || 'Refund';
                            await api.post(`/customers/payments/${p.id}/refund`, { amount: Number(amt), reason });
                            push('Payment refunded. Points adjusted.'); load();
                          }}
                          className="text-rose-500 hover:underline text-xs"
                        >Refund</button>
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
          <CardHeader title="Loyalty Points & Rewards"
            action={<button onClick={() => setAdjustPoints(true)} className="btn-primary"><Gem className="w-4 h-4" /> Adjust Points</button>} />
          <div className="divide-y divide-cream-200">
            {loyalty.transactions.length === 0 ? (
              <EmptyState icon={<Crown className="w-8 h-8" />} title="No loyalty transactions" hint="Points will appear here once payments are recorded." />
            ) : loyalty.transactions.map((tx) => (
              <div key={tx.id} className="flex items-center gap-4 p-4">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                  tx.amount >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-500'
                }`}>
                  {tx.amount >= 0 ? <PlusCircle className="w-5 h-5" /> : <MinusCircle className="w-5 h-5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-ink-700 capitalize">{tx.type.replace('_', ' ')} {tx.reason ? `· ${tx.reason}` : ''}</p>
                    <span className={`font-medium ${tx.amount >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                      {tx.amount >= 0 ? '+' : ''}{formatNumber(tx.amount)} pts
                    </span>
                  </div>
                  <div className="flex items-center gap-3 mt-1 text-xs text-ink-400">
                    <span>{formatDateTime(tx.created_at)}</span>
                    <span>Balance: {formatNumber(tx.balance_after)}</span>
                    {tx.expires_at && <span>Expires: {formatDate(tx.expires_at)}</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === 'campaigns' && (
        <Card>
          <CardHeader title="SMS Campaign History" />
          <div className="divide-y divide-cream-200">
            {data.campaigns.length === 0 ? (
              <EmptyState icon={<MessageSquare className="w-8 h-8" />} title="Not in any campaigns yet" hint="This customer hasn't received SMS campaigns." />
            ) : data.campaigns.map((c: any) => (
              <div key={c.id} className="flex items-center justify-between gap-4 p-4">
                <div className="min-w-0">
                  <p className="font-medium text-ink-700">{c.name}</p>
                  <p className="text-xs text-ink-400">{formatDateTime(c.sent_at || c.created_at)}</p>
                </div>
                <span className={`badge badge-${c.status}`}>{c.status}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === 'notes' && (
        <Card>
          <CardHeader title="Notes" subtitle="Optional internal notes about this customer" />
          <div className="p-5">
            <div className="flex gap-3">
              <StickyNote className="w-5 h-5 text-ink-300 mt-0.5 shrink-0" />
              <p className="text-sm text-ink-600 whitespace-pre-wrap">{customer.notes || 'No notes have been added for this customer.'}</p>
            </div>
            {customer.notes && (
              <button
                onClick={async () => {
                  const notes = prompt('Edit notes:', customer.notes);
                  if (notes != null) { await api.put(`/customers/${id}`, { notes }); push('Notes updated.'); load(); }
                }}
                className="btn-secondary mt-4"
              ><Pencil className="w-4 h-4" /> Edit Notes</button>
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

  useEffect(() => { if (open) setForm(customer); }, [open, customer]);

  const save = async () => {
    await api.put(`/customers/${customer.id}`, form);
    push('Customer updated.'); onSaved(); onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Edit Customer" size="md"
      footer={<><button onClick={onClose} className="btn-secondary">Cancel</button><button onClick={save} className="btn-primary">Save Changes</button></>}>
      <div className="space-y-4">
        <div><label className="label">Full Name</label><input className="input" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></div>
        <div><label className="label">Phone</label><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
        <div><label className="label">Email</label><input className="input" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
        <div><label className="label">Date of Birth</label><input type="date" className="input" value={form.date_of_birth || ''} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Status</label>
            <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="active">Active</option><option value="inactive">Inactive</option>
            </select>
          </div>
          <div><label className="label">SMS Consent</label>
            <select className="input" value={form.consent_sms ? '1' : '0'} onChange={(e) => setForm({ ...form, consent_sms: e.target.value === '1' })}>
              <option value="1">Consented</option><option value="0">Not consented</option>
            </select>
          </div>
        </div>
        <div>
          <label className="label">Opt Out (Marketing SMS)</label>
          <label className="flex items-center gap-2 text-sm text-ink-600 cursor-pointer">
            <input type="checkbox" checked={!!form.opt_out} onChange={(e) => setForm({ ...form, opt_out: e.target.checked })} className="w-4 h-4 accent-rose-500" />
            Customer has opted out of promotional SMS
          </label>
        </div>
        <div><label className="label">Notes</label><textarea className="input" rows={3} value={form.notes || ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
      </div>
    </Modal>
  );
}

function TreatmentModal({ open, onClose, customerId, onSaved }: {
  open: boolean; onClose: () => void; customerId: number; onSaved: () => void;
}) {
  const { push } = useToast();
  const [form, setForm] = useState({ name: '', category: 'General', date_performed: new Date().toISOString().slice(0, 10), amount_paid: '', specialist: '', notes: '' });

  useEffect(() => { if (open) setForm({ name: '', category: 'General', date_performed: new Date().toISOString().slice(0, 10), amount_paid: '', specialist: '', notes: '' }); }, [open]);

  const save = async () => {
    try {
      await api.post(`/customers/${customerId}/treatments`, { ...form, amount_paid: Number(form.amount_paid) || 0 });
      push('Treatment added. Spending and points updated.'); onSaved(); onClose();
    } catch (e: any) { push(e.message, 'error'); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Add Treatment" size="md"
      footer={<><button onClick={onClose} className="btn-secondary">Cancel</button><button onClick={save} className="btn-primary">Add Treatment</button></>}>
      <div className="space-y-4">
        <div><label className="label">Treatment / Surgery Name</label><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Hydrafacial" autoFocus /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Category</label><input className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></div>
          <div><label className="label">Date Performed</label><input type="date" className="input" value={form.date_performed} onChange={(e) => setForm({ ...form, date_performed: e.target.value })} /></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Amount Paid (Toman)</label><input type="number" className="input" value={form.amount_paid} onChange={(e) => setForm({ ...form, amount_paid: e.target.value })} placeholder="0" /></div>
          <div><label className="label">Specialist</label><input className="input" value={form.specialist} onChange={(e) => setForm({ ...form, specialist: e.target.value })} /></div>
        </div>
        <div><label className="label">Notes</label><textarea className="input" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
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
      push('Points adjusted.'); onSaved(); onClose();
    } catch (e: any) { push(e.message, 'error'); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Adjust Loyalty Points" size="sm"
      footer={<><button onClick={onClose} className="btn-secondary">Cancel</button><button onClick={save} className="btn-primary">Apply</button></>}>
      <div className="space-y-4">
        <div>
          <label className="label">Type</label>
          <div className="flex gap-2">
            <button onClick={() => setType('add')} className={`flex-1 py-2 rounded-xl text-sm font-medium border ${type === 'add' ? 'bg-emerald-50 border-emerald-300 text-emerald-600' : 'border-cream-300 text-ink-500'}`}>+ Add Points</button>
            <button onClick={() => setType('deduct')} className={`flex-1 py-2 rounded-xl text-sm font-medium border ${type === 'deduct' ? 'bg-red-50 border-red-300 text-red-600' : 'border-cream-300 text-ink-500'}`}>− Deduct</button>
          </div>
        </div>
        <div><label className="label">Amount</label><input type="number" className="input" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" autoFocus /></div>
        <div><label className="label">Reason</label><input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Promo bonus" /></div>
      </div>
    </Modal>
  );
}
