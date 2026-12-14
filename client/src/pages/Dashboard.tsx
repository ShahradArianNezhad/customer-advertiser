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
import { useSettings } from './settings';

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
    return <Card><Loading label="Loading dashboard…" /></Card>;
  }

  const k = data.kpis;
  // Combine category + name popularity for the pie chart.
  const popular = data.popularNames.length
    ? data.popularNames.map((p) => ({ name: p.name, count: p.c }))
    : data.popularTreatments.map((p) => ({ name: p.category, count: p.c }));

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-ink-800">
            Welcome back, {user?.full_name?.split(' ')[0] || 'there'} 👋
          </h1>
          <p className="text-sm text-ink-400">Here's what's happening across your clinic today.</p>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard icon={Users} label="Total Customers" value={formatNumber(k.totalCustomers)} tone="rose" />
        <KpiCard icon={Wallet} label="Total Revenue" value={formatCurrency(k.totalRevenue, currency, tomanToRial)} tone="ink" />
        <KpiCard icon={TrendingUp} label="Revenue (This Month)" value={formatCurrency(k.revenueThisMonth, currency, tomanToRial)} tone="ink" />
        <KpiCard icon={Sparkles} label="Visits (This Month)" value={formatNumber(k.visitedThisMonth)} tone="rose" />
        <KpiCard icon={CalendarClock} label="New (This Month)" value={formatNumber(k.newThisMonth)} tone="ink" />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader title="Revenue Trend" subtitle="Monthly revenue over the last 12 months" />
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
                  formatter={(v: number) => [formatCurrency(v, currency, tomanToRial), 'Revenue']}
                />
                <Area type="monotone" dataKey="revenue" stroke="#c96b5d" strokeWidth={2} fill="url(#revGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Popular Treatments" subtitle="By procedure count" />
          <div className="p-5 h-72">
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
            <div className="space-y-1.5 mt-3">
              {popular.slice(0, 5).map((t, i) => (
                <div key={t.name} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 text-ink-600">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: TREATMENT_COLORS[i % TREATMENT_COLORS.length] }} />
                    {t.name}
                  </span>
                  <span className="text-ink-400">{t.count}</span>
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
            title="Top Spenders"
            action={<Link to="/customers" className="text-xs text-rose-500 hover:underline">View all</Link>}
          />
          <div className="divide-y divide-cream-200">
            {data.highestSpending.map((c, i) => (
              <Link key={c.id} to={`/customers/${c.id}`} className="flex items-center gap-3 p-3.5 hover:bg-cream-50 transition-colors">
                <span className="text-ink-300 font-semibold w-5 text-sm">{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-ink-700 truncate">{c.name}</p>
                </div>
                <span className="text-sm font-semibold text-ink-700">{formatCurrency(c.totalSpent, currency, tomanToRial)}</span>
              </Link>
            ))}
            {data.highestSpending.length === 0 && <p className="p-4 text-sm text-ink-400">No spending yet.</p>}
          </div>
        </Card>

        <Card>
          <CardHeader title="Most Loyal" subtitle="Highest points balance" />
          <div className="divide-y divide-cream-200">
            {data.mostLoyal.map((c, i) => (
              <Link key={c.id} to={`/customers/${c.id}`} className="flex items-center gap-3 p-3.5 hover:bg-cream-50 transition-colors">
                <Crown className="w-4 h-4 text-amber-400" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-ink-700 truncate">{c.name}</p>
                </div>
                <span className="text-sm font-semibold text-amber-600">{formatNumber(c.points)} pts</span>
              </Link>
            ))}
            {data.mostLoyal.length === 0 && <p className="p-4 text-sm text-ink-400">No points earned yet.</p>}
          </div>
        </Card>

        <Card>
          <CardHeader title="Near Next Tier" subtitle="Close to upgrading" />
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
                  <p className="text-xs text-ink-400 mt-1">{c.remaining > 0 ? `${formatNumber(c.remaining)} to next tier` : 'Qualified!'}</p>
                </div>
              </Link>
            ))}
            {data.nearNextTier.length === 0 && <p className="p-4 text-sm text-ink-400">No customers near a tier.</p>}
          </div>
        </Card>
      </div>

      {/* Inactive customers */}
      <Card>
        <CardHeader
          title="Customers Who Haven't Visited Recently"
          subtitle="Inactive over a long period"
          action={<TrendingDown className="w-4 h-4 text-ink-300" />}
        />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-ink-400 border-b border-cream-200">
                <th className="text-left font-medium px-5 py-2.5">Customer</th>
                <th className="text-left font-medium px-5 py-2.5">Last Visit</th>
                <th className="text-left font-medium px-5 py-2.5">Since</th>
                <th className="text-right font-medium px-5 py-2.5"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-200">
              {data.inactiveCustomers.map((c) => (
                <tr key={c.id} className="hover:bg-cream-50">
                  <td className="px-5 py-3">
                    <Link to={`/customers/${c.id}`} className="font-medium text-ink-700 hover:text-rose-500">{c.name}</Link>
                  </td>
                  <td className="px-5 py-3 text-ink-500">{formatDate(c.lastVisit)}</td>
                  <td className="px-5 py-3 text-ink-500">{c.daysSinceLast != null ? `${c.daysSinceLast} days` : '—'}</td>
                  <td className="px-5 py-3 text-right">
                    <Link to={`/customers/${c.id}`} className="text-rose-500 hover:underline text-xs">Re-engage →</Link>
                  </td>
                </tr>
              ))}
              {data.inactiveCustomers.length === 0 && (
                <tr><td colSpan={4} className="px-5 py-8 text-center text-sm text-ink-400">No inactive customers.</td></tr>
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
