import { useEffect, useState } from 'react';
import { ScrollText, Search } from 'lucide-react';
import { api, type AuditLog } from '../api';
import { formatDateTime } from '../lib/format';
import { Card, Loading, EmptyState } from '../components/ui';

export default function Audit() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    api.get<AuditLog[]>('/audit')
      .then(setLogs)
      .finally(() => setLoading(false));
  }, []);

  const filtered = logs.filter((l) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return l.action.toLowerCase().includes(q) || (l.username || '').toLowerCase().includes(q) || (l.entity || '').toLowerCase().includes(q);
  });

  return (
    <div className="space-y-5 animate-fade-in">
      <div>
        <h1 className="text-xl font-semibold text-ink-800">Audit Logs</h1>
        <p className="text-sm text-ink-400">A record of important actions performed in the system.</p>
      </div>

      <Card className="p-3">
        <div className="relative">
          <Search className="w-4 h-4 text-ink-300 absolute left-3 top-1/2 -translate-y-1/2" />
          <input className="input pl-9" placeholder="Search by action, user, or entity…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? <Loading label="Loading audit logs…" /> :
          filtered.length === 0 ? <EmptyState icon={<ScrollText className="w-8 h-8" />} title="No audit logs" hint="Actions will appear here once performed." /> :
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-ink-400 border-b border-cream-200 bg-cream-50/50">
                  <th className="text-left font-medium px-5 py-3">Time</th>
                  <th className="text-left font-medium px-5 py-3">User</th>
                  <th className="text-left font-medium px-5 py-3">Action</th>
                  <th className="text-left font-medium px-5 py-3">Entity</th>
                  <th className="text-left font-medium px-5 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200">
                {filtered.map((l) => (
                  <tr key={l.id} className="hover:bg-cream-50">
                    <td className="px-5 py-3 text-ink-500 whitespace-nowrap">{formatDateTime(l.created_at)}</td>
                    <td className="px-5 py-3 font-medium text-ink-700">{l.username || '—'}</td>
                    <td className="px-5 py-3"><span className="badge badge-tier-Standard">{l.action}</span></td>
                    <td className="px-5 py-3 text-ink-500">{l.entity || '—'}{l.entity_id ? ` #${l.entity_id}` : ''}</td>
                    <td className="px-5 py-3 text-ink-400 text-xs max-w-xs truncate">{l.details || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        }
      </Card>
    </div>
  );
}
