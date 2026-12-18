import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus, Search, Users as UsersIcon, ChevronLeft, Filter, X
} from 'lucide-react';
import { api, type CustomerListResult } from '../api';
import { formatCurrency, formatNumber, formatDate } from '../lib/format';
import { Card, Loading, EmptyState, TierBadge } from '../components/ui';
import { useToast } from '../toast';
import { useSettings } from './useSettings';
import { t } from '../i18n';

const SORTS = [
  { value: 'totalSpent', label: t('sort.totalSpent') },
  { value: 'visitCount', label: t('sort.visitCount') },
  { value: 'registration_date', label: t('sort.registration_date') }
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
      push(t('toast.customerCreated', { name: c.full_name }));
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-ink-800">{t('customers.title')}</h1>
          <p className="text-sm text-ink-400">{t('customers.count', { n: formatNumber(data ? data.total : 0) })}</p>
        </div>
        <button onClick={() => setShowAdd(true)} className="btn-primary">
          <Plus className="w-4 h-4" /> {t('customers.addCustomer')}
        </button>
      </div>

      {/* Search & filter bar */}
      <Card className="p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[160px] w-full sm:w-auto">
            <Search className="w-4 h-4 text-ink-300 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              className="input ps-9"
              placeholder={t('customers.searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button
            onClick={() => setShowFilters((v) => !v)}
            className={`btn-secondary ${showFilters ? 'bg-rose-50 border-rose-300 text-rose-500' : ''}`}
          >
            <Filter className="w-4 h-4" /> {t('common.filter')}
          </button>
          <select className="input w-auto" value={sort} onChange={(e) => setSort(e.target.value)}>
            {SORTS.map((s) => <option key={s.value} value={s.value}>{t('common.sort')}: {s.label}</option>)}
          </select>
          <button onClick={() => setOrder((o) => (o === 'desc' ? 'asc' : 'desc'))} className="btn-secondary">
            {order === 'desc' ? t('customers.descending') : t('customers.ascending')}
          </button>
        </div>

        {showFilters && (
          <div className="flex items-center gap-2 mt-3 pt-3 border-t border-cream-200 animate-fade-in">
            <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">{t('customers.allStatuses')}</option>
              <option value="active">{t('customers.active')}</option>
              <option value="inactive">{t('customers.inactive')}</option>
            </select>
            {(status) && <button onClick={() => setStatus('')} className="btn-ghost"><X className="w-4 h-4" /> {t('common.clear')}</button>}
          </div>
        )}
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <Loading label={t('common.loading')} />
        ) : !data || data.customers.length === 0 ? (
          <EmptyState icon={<UsersIcon className="w-8 h-8" />} title={t('customers.noCustomers')} hint={t('customers.noCustomersHint')} />
        ) : (
          <>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm min-w-[680px]">
              <thead>
                <tr className="text-xs text-ink-400 border-b border-cream-200 bg-cream-50/50">
                  <th className="text-start font-medium px-5 py-3">{t('customers.customer')}</th>
                  <th className="text-start font-medium px-5 py-3">{t('customers.tier')}</th>
                  <th className="text-end font-medium px-5 py-3">{t('customers.points')}</th>
                  <th className="text-end font-medium px-5 py-3">{t('customers.spent')}</th>
                  <th className="text-center font-medium px-5 py-3">{t('customers.visits')}</th>
                  <th className="text-start font-medium px-5 py-3">{t('customers.lastVisit')}</th>
                  <th className="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200">
                {data.customers.map((c) => (
                  <tr key={c.id} className="hover:bg-cream-50 transition-colors">
                    <td className="px-5 py-3">
                      <Link to={`/customers/${c.id}`} className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-rose-100 flex items-center justify-center text-rose-600 font-semibold text-sm shrink-0">
                          {c.full_name.trim().charAt(0)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-ink-700 hover:text-rose-500 truncate">{c.full_name}</p>
                          <p className="text-xs text-ink-400" dir="ltr">{c.phone}</p>
                        </div>
                      </Link>
                    </td>
                    <td className="px-5 py-3"><TierBadge tier={c.tier} /></td>
                    <td className="px-5 py-3 text-end font-medium text-amber-600">{formatNumber(c.balance)}</td>
                    <td className="px-5 py-3 text-end text-ink-600">{formatCurrency(c.totalSpent, currency, tomanToRial)}</td>
                    <td className="px-5 py-3 text-center text-ink-500">{formatNumber(c.visitCount)}</td>
                    <td className="px-5 py-3 text-ink-500">{formatDate(c.lastVisit)}</td>
                    <td className="px-5 py-3 text-end">
                      <Link to={`/customers/${c.id}`} className="text-rose-500 hover:underline inline-flex items-center gap-0.5">
                        {t('common.view')} <ChevronLeft className="w-4 h-4" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden divide-y divide-cream-200">
            {data.customers.map((c) => (
              <Link key={c.id} to={`/customers/${c.id}`} className="flex items-center gap-3 p-4 hover:bg-cream-50 active:bg-cream-100 transition-colors">
                <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center text-rose-600 font-semibold text-sm shrink-0">
                  {c.full_name.trim().charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-ink-700 truncate">{c.full_name}</p>
                    <TierBadge tier={c.tier} />
                  </div>
                  <p className="text-xs text-ink-400" dir="ltr">{c.phone}</p>
                  <div className="flex items-center gap-2.5 mt-1 text-xs text-ink-500">
                    <span className="text-amber-600 font-medium">{formatNumber(c.balance)} {t('dashboard.pts')}</span>
                    <span>{formatCurrency(c.totalSpent, currency, tomanToRial)}</span>
                    <span>{formatNumber(c.visitCount)} {t('customers.visits')}</span>
                  </div>
                </div>
                <ChevronLeft className="w-4 h-4 text-ink-300 shrink-0" />
              </Link>
            ))}
          </div>
          </>
        )}
      </Card>

      {/* Add customer modal */}
      {showAdd && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink-900/30" onClick={() => setShowAdd(false)} />
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-pop border border-cream-200 animate-scale-in p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-base font-semibold text-ink-800">{t('customers.addNew')}</h3>
              <button onClick={() => setShowAdd(false)} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="label">{t('customers.fullName')}</label>
                <input className="input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={t('customers.nameExample')} autoFocus />
              </div>
              <div>
                <label className="label">{t('customers.phoneNumber')}</label>
                <input className="input" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder={t('customers.phoneExample')} />
                <p className="text-xs text-ink-400 mt-1">{t('customers.phoneUnique')}</p>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button onClick={() => setShowAdd(false)} className="btn-secondary">{t('common.cancel')}</button>
                <button onClick={createCustomer} disabled={creating} className="btn-primary">
                  {creating ? t('common.loading') : t('customers.createCustomer')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
