import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus, Search, Users as UsersIcon, ChevronRight, Filter, X
} from 'lucide-react';
import { api, type CustomerListResult, type CustomerStats } from '../api';
import { formatCurrency, formatNumber, formatDate } from '../lib/format';
import { Card, Loading, EmptyState, TierBadge } from '../components/ui';
import { useToast } from '../toast';
import { useSettings } from './settings';

const SORTS = [
  { value: 'totalSpent', label: 'Total Spending' },
  { value: 'visitCount', label: 'Number of Visits' },
  { value: 'registration_date', label: 'Registration Date' }
];

export default function Customers() {
  const { settings } = useSettings();
  const currency = settings.currency || 'Toman';
  const tomanToRial = settings.toman_to_rial || '10';
  const { push } = useToast();

  const [data, setData] = useState<CustomerListResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('totalSpent');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');
  const [status, setStatus] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const load = useMemo(() => () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    params.set('sort', sort);
    params.set('order', order);
    if (status) params.set('status', status);
    api.get<CustomerListResult>(`/customers?${params}`)
      .then(setData)
      .catch((e) => push(e.message, 'error'))
      .finally(() => setLoading(false));
  }, [search, sort, order, status, push]);

  useEffect(() => { load(); }, [load]);

  // Add customer modal state
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [creating, setCreating] = useState(false);

  const createCustomer = async () => {
    if (!newName.trim() || !newPhone.trim()) return;
    setCreating(true);
    try {
      const c = await api.post<any>('/customers', { full_name: newName.trim(), phone: newPhone.trim() });
      push(`Customer "${c.full_name}" created.`);
      setShowAdd(false); setNewName(''); setNewPhone('');
      load();
    } catch (e: any) {
      push(e.message, 'error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-ink-800">Customers</h1>
          <p className="text-sm text-ink-400">{data ? formatNumber(data.total) : 0} registered customers</p>
        </div>
        <button onClick={() => setShowAdd(true)} className="btn-primary">
          <Plus className="w-4 h-4" /> Add Customer
        </button>
      </div>

      {/* Search & filter bar */}
      <Card className="p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-ink-300 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className="input pl-9"
              placeholder="Search by name or phone…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button
            onClick={() => setShowFilters((v) => !v)}
            className={`btn-secondary ${showFilters ? 'bg-rose-50 border-rose-300 text-rose-500' : ''}`}
          >
            <Filter className="w-4 h-4" /> Filter
          </button>
          <select className="input w-auto" value={sort} onChange={(e) => setSort(e.target.value)}>
            {SORTS.map((s) => <option key={s.value} value={s.value}>Sort: {s.label}</option>)}
          </select>
          <button onClick={() => setOrder((o) => (o === 'desc' ? 'asc' : 'desc'))} className="btn-secondary">
            {order === 'desc' ? 'Descending' : 'Ascending'}
          </button>
        </div>

        {showFilters && (
          <div className="flex items-center gap-2 mt-3 pt-3 border-t border-cream-200 animate-fade-in">
            <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            {(status) && <button onClick={() => setStatus('')} className="btn-ghost"><X className="w-4 h-4" /> Clear</button>}
          </div>
        )}
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <Loading label="Loading customers…" />
        ) : !data || data.customers.length === 0 ? (
          <EmptyState icon={<UsersIcon className="w-8 h-8" />} title="No customers found" hint="Try adjusting your search or add a new customer." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-ink-400 border-b border-cream-200 bg-cream-50/50">
                  <th className="text-left font-medium px-5 py-3">Customer</th>
                  <th className="text-left font-medium px-5 py-3">Tier</th>
                  <th className="text-right font-medium px-5 py-3">Points</th>
                  <th className="text-right font-medium px-5 py-3">Spent</th>
                  <th className="text-center font-medium px-5 py-3">Visits</th>
                  <th className="text-left font-medium px-5 py-3">Last Visit</th>
                  <th className="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200">
                {data.customers.map((c) => (
                  <tr key={c.id} className="hover:bg-cream-50 transition-colors">
                    <td className="px-5 py-3">
                      <Link to={`/customers/${c.id}`} className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-rose-100 flex items-center justify-center text-rose-600 font-semibold text-sm shrink-0">
                          {c.full_name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-ink-700 hover:text-rose-500 truncate">{c.full_name}</p>
                          <p className="text-xs text-ink-400">{c.phone}</p>
                        </div>
                      </Link>
                    </td>
                    <td className="px-5 py-3"><TierBadge tier={c.stats.tier} /></td>
                    <td className="px-5 py-3 text-right font-medium text-amber-600">{formatNumber(c.stats.balance)}</td>
                    <td className="px-5 py-3 text-right text-ink-600">{formatCurrency(c.stats.totalSpent, currency, tomanToRial)}</td>
                    <td className="px-5 py-3 text-center text-ink-500">{c.stats.visitCount}</td>
                    <td className="px-5 py-3 text-ink-500">{c.stats.lastVisit ? formatDate(c.stats.lastVisit) : '—'}</td>
                    <td className="px-5 py-3 text-right">
                      <Link to={`/customers/${c.id}`} className="text-rose-500 hover:underline inline-flex items-center gap-0.5">
                        View <ChevronRight className="w-4 h-4" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add customer modal */}
      {showAdd && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink-900/30" onClick={() => setShowAdd(false)} />
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-pop border border-cream-200 animate-scale-in p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-base font-semibold text-ink-800">Add New Customer</h3>
              <button onClick={() => setShowAdd(false)} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="label">Full Name</label>
                <input className="input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Sara Ahmadi" autoFocus />
              </div>
              <div>
                <label className="label">Phone Number</label>
                <input className="input" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="e.g. 09121234567" />
                <p className="text-xs text-ink-400 mt-1">Phone numbers are unique — duplicates are prevented automatically.</p>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button onClick={() => setShowAdd(false)} className="btn-secondary">Cancel</button>
                <button onClick={createCustomer} disabled={creating} className="btn-primary">
                  {creating ? 'Creating…' : 'Create Customer'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
