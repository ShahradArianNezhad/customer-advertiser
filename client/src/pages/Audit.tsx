import { useEffect, useState } from 'react';
import { ScrollText, Search } from 'lucide-react';
import { api, type AuditLog } from '../api';
import { formatDateTime } from '../lib/format';
import { Card, Loading, EmptyState } from '../components/ui';
import { t, auditActionLabel } from '../i18n';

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
    const q = search.trim().toLowerCase();
    return (
      l.action.toLowerCase().includes(q) ||
      auditActionLabel(l.action).includes(search.trim()) ||
      (l.username || '').toLowerCase().includes(q) ||
      (l.entity || '').toLowerCase().includes(q)
    );
  });

  const entityLabel = (e?: string | null) => {
    if (!e) return '—';
    const label = t(`entity.${e}`);
    return label === `entity.${e}` ? e : label;
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div>
        <h1 className="text-xl font-semibold text-ink-800">{t('audit.title')}</h1>
        <p className="text-sm text-ink-400">{t('audit.subtitle')}</p>
      </div>

      <Card className="p-3">
        <div className="relative">
          <Search className="w-4 h-4 text-ink-300 absolute start-3 top-1/2 -translate-y-1/2" />
          <input className="input ps-9" placeholder={t('audit.searchPlaceholder')} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? <Loading label={t('common.loading')} /> :
          filtered.length === 0 ? <EmptyState icon={<ScrollText className="w-8 h-8" />} title={t('audit.noLogs')} hint={t('audit.logsAppear')} /> :
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[560px] md:min-w-0">
              <thead>
                <tr className="text-xs text-ink-400 border-b border-cream-200 bg-cream-50/50">
                  <th className="text-start font-medium px-5 py-3">{t('audit.time')}</th>
                  <th className="text-start font-medium px-5 py-3">{t('audit.user')}</th>
                  <th className="text-start font-medium px-5 py-3">{t('audit.action')}</th>
                  <th className="text-start font-medium px-5 py-3">{t('audit.entity')}</th>
                  <th className="text-start font-medium px-5 py-3">{t('audit.details')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200">
                {filtered.map((l) => (
                  <tr key={l.id} className="hover:bg-cream-50">
                    <td className="px-5 py-3 text-ink-500 whitespace-nowrap">{formatDateTime(l.created_at)}</td>
                    <td className="px-5 py-3 font-medium text-ink-700">{l.username || '—'}</td>
                    <td className="px-5 py-3"><span className="badge badge-tier-Standard">{auditActionLabel(l.action)}</span></td>
                    <td className="px-5 py-3 text-ink-500">{entityLabel(l.entity)}{l.entity_id ? ` #${l.entity_id}` : ''}</td>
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
