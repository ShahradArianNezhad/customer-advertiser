import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import {
  Users, Wallet, TrendingUp, Sparkles, CalendarClock, Crown, TrendingDown
} from 'lucide-react';
import { api, type DashboardData, type RevenuePoint } from '../api';
import { formatCurrency, formatNumber, formatDate } from '../lib/format';
import { Card, CardHeader, Loading, TierBadge } from '../components/ui';
import { useAuth } from '../auth';
import { useSettings } from './useSettings';
import { t } from '../i18n';

const TREATMENT_COLORS = ['#c96b5d', '#e08a7d', '#b3afa6', '#8a857c', '#eeb0a6', '#d6d4cf', '#c96b5d'];

export default function Dashboard() {
  const { user } = useAuth();
  const { settings } = useSettings();
  const currency = settings.currency || 'Toman';
  const tomanToRial = settings.toman_to_rial || '10';
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get<DashboardData>('/dashboard')
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return <Card><Loading label={t('common.loading')} /></Card>;
  }

  const k = data.kpis;
  // Combine category + name popularity for the pie chart.
  const popular = data.popularNames.length
    ? data.popularNames.map((p) => ({ name: p.name, count: p.c }))
    : data.popularTreatments.map((p) => ({ name: p.category, count: p.c }));

  const firstName = (user?.full_name && user.full_name.trim().split(' ')[0]) || t('common.default');

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-ink-800">
            {t('dashboard.welcome', { name: firstName })}
          </h1>
          <p className="text-sm text-ink-400">{t('dashboard.subtitle')}</p>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard icon={Users} label={t('kpi.totalCustomers')} value={formatNumber(k.totalCustomers)} tone="rose" />
        <KpiCard icon={Wallet} label={t('kpi.totalRevenue')} value={formatCurrency(k.totalRevenue, currency, tomanToRial)} tone="ink" />
        <KpiCard icon={TrendingUp} label={t('kpi.revenueThisMonth')} value={formatCurrency(k.revenueThisMonth, currency, tomanToRial)} tone="ink" />
        <KpiCard icon={Sparkles} label={t('kpi.visitsThisMonth')} value={formatNumber(k.visitedThisMonth)} tone="rose" />
        <KpiCard icon={CalendarClock} label={t('kpi.newThisMonth')} value={formatNumber(k.newThisMonth)} tone="ink" />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader title={t('dashboard.revenueTrend')} subtitle={t('dashboard.revenueTrendSub')} />
          <div className="p-5 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.revenueSeries || []} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#c96b5d" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#c96b5d" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f3e9dd" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#8a857c' }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#8a857c' }} tickLine={false} axisLine={false}
                  tickFormatter={(v) => formatNumber(v)} />
                <Tooltip
                  contentStyle={{ borderRadius: 12, border: '1px solid #f3e9dd', fontSize: 12 }}
                  formatter={(v: number) => [formatCurrency(v, currency, tomanToRial), t('dashboard.revenue')]}
                />
                <Area type="monotone" dataKey="revenue" stroke="#c96b5d" strokeWidth={2} fill="url(#revGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title={t('dashboard.popularTreatments')} subtitle={t('dashboard.popularTreatmentsSub')} />
          <div className="p-5 flex flex-col gap-3">
            <div className="h-56 sm:h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={popular} dataKey="count" nameKey="name" innerRadius={45} outerRadius={75} paddingAngle={2}>
                    {popular.map((_, i) => (
                      <Cell key={i} fill={TREATMENT_COLORS[i % TREATMENT_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #f3e9dd', fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-1.5">
              {popular.slice(0, 5).map((tr, i) => (
                <div key={tr.name} className="flex items-center justify-between text-xs gap-2">
                  <span className="flex items-center gap-2 text-ink-600 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: TREATMENT_COLORS[i % TREATMENT_COLORS.length] }} />
                    <span className="truncate">{tr.name}</span>
                  </span>
                  <span className="text-ink-400 shrink-0">{formatNumber(tr.count)}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Lists row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader
            title={t('dashboard.topSpenders')}
            action={<Link to="/customers" className="text-xs text-rose-500 hover:underline">{t('dashboard.viewAll')}</Link>}
          />
          <div className="divide-y divide-cream-200">
            {data.highestSpending.map((c, i) => (
              <Link key={c.id} to={`/customers/${c.id}`} className="flex items-center gap-3 p-3.5 hover:bg-cream-50 transition-colors">
                <span className="text-ink-300 font-semibold w-5 text-sm">{formatNumber(i + 1)}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-ink-700 truncate">{c.name}</p>
                </div>
                <span className="text-sm font-semibold text-ink-700">{formatCurrency(c.totalSpent, currency, tomanToRial)}</span>
              </Link>
            ))}
            {data.highestSpending.length === 0 && <p className="p-4 text-sm text-ink-400">{t('dashboard.noSpending')}</p>}
          </div>
        </Card>

        <Card>
          <CardHeader title={t('dashboard.mostLoyal')} subtitle={t('dashboard.pts')} />
          <div className="divide-y divide-cream-200">
            {data.mostLoyal.map((c, i) => (
              <Link key={c.id} to={`/customers/${c.id}`} className="flex items-center gap-3 p-3.5 hover:bg-cream-50 transition-colors">
                <Crown className="w-4 h-4 text-amber-400" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-ink-700 truncate">{c.name}</p>
                </div>
                <span className="text-sm font-semibold text-amber-600">{formatNumber(c.points)} {t('dashboard.pts')}</span>
              </Link>
            ))}
            {data.mostLoyal.length === 0 && <p className="p-4 text-sm text-ink-400">{t('dashboard.noPoints')}</p>}
          </div>
        </Card>

        <Card>
          <CardHeader title={t('dashboard.nearNextTier')} subtitle={t('dashboard.nearNextTierSub')} />
          <div className="divide-y divide-cream-200">
            {data.nearNextTier.map((c) => (
              <Link key={c.customer.id} to={`/customers/${c.customer.id}`} className="flex items-center gap-3 p-3.5 hover:bg-cream-50 transition-colors">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-ink-700 truncate">{c.customer.full_name}</p>
                    <TierBadge tier={c.tier} />
                  </div>
                  <div className="mt-1.5 h-1.5 bg-cream-200 rounded-full overflow-hidden">
                    <div className="h-full bg-rose-400 rounded-full" style={{ width: `${c.percent}%` }} />
                  </div>
                  <p className="text-xs text-ink-400 mt-1">{c.remaining > 0 ? t('dashboard.remainingToNext', { n: formatNumber(c.remaining) }) : t('dashboard.qualified')}</p>
                </div>
              </Link>
            ))}
            {data.nearNextTier.length === 0 && <p className="p-4 text-sm text-ink-400">{t('dashboard.noNearTier')}</p>}
          </div>
        </Card>
      </div>

      {/* Inactive customers */}
      <Card>
        <CardHeader
          title={t('dashboard.inactiveTitle')}
          subtitle={t('dashboard.inactiveSub')}
          action={<TrendingDown className="w-4 h-4 text-ink-300" />}
        />
        <div className="overflow-x-auto scroll-x">
          <table className="w-full text-sm min-w-[560px] md:min-w-0">
            <thead>
              <tr className="text-xs text-ink-400 border-b border-cream-200">
                <th className="text-start font-medium px-5 py-2.5">{t('customers.customer')}</th>
                <th className="text-start font-medium px-5 py-2.5">{t('customers.lastVisit')}</th>
                  <th className="text-start font-medium px-5 py-2.5">{t('detail.daysSinceLastVisit')}</th>
                <th className="text-end font-medium px-5 py-2.5"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-200">
              {data.inactiveCustomers.map((c) => (
                <tr key={c.id} className="hover:bg-cream-50">
                  <td className="px-5 py-3">
                    <Link to={`/customers/${c.id}`} className="font-medium text-ink-700 hover:text-rose-500">{c.name}</Link>
                  </td>
                  <td className="px-5 py-3 text-ink-500">{formatDate(c.lastVisit)}</td>
                  <td className="px-5 py-3 text-ink-500">{c.daysSinceLast != null ? `${formatNumber(c.daysSinceLast)} ${t('misc.days')}` : '—'}</td>
                  <td className="px-5 py-3 text-end">
                    <Link to={`/customers/${c.id}`} className="text-rose-500 hover:underline text-xs">{t('dashboard.reEngage')}</Link>
                  </td>
                </tr>
              ))}
              {data.inactiveCustomers.length === 0 && (
                <tr><td colSpan={4} className="px-5 py-8 text-center text-sm text-ink-400">{t('dashboard.noInactive')}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function KpiCard({ icon: Icon, label, value, tone }: {
  icon: any; label: string; value: string; tone: 'rose' | 'ink';
}) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-ink-400">{label}</p>
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${tone === 'rose' ? 'bg-rose-50 text-rose-500' : 'bg-cream-100 text-ink-500'}`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>
      <p className="text-2xl font-semibold text-ink-800 mt-3">{value}</p>
    </Card>
  );
}
