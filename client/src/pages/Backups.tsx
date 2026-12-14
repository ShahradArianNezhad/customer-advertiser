import { useEffect, useState, useCallback } from 'react';
import { HardDrive, Download, RotateCcw, Upload, Plus } from 'lucide-react';
import { api, type Backup } from '../api';
import { formatDateTime, formatNumber } from '../lib/format';
import { Card, CardHeader, Loading, EmptyState } from '../components/ui';
import { useToast } from '../toast';

export default function Backups() {
  const { push } = useToast();
  const [backups, setBackups] = useState<Backup[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [restoring, setRestoring] = useState<number | null>(null);
  const [file, setFile] = useState<File | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    api.get<Backup[]>('/backups')
      .then(setBackups)
      .catch((e) => push(e.message, 'error'))
      .finally(() => setLoading(false));
  }, [push]);

  useEffect(() => { load(); }, [load]);

  const create = async () => {
    setCreating(true);
    try {
      await api.post('/backups', { note: 'Manual backup' });
      push('Backup created.');
      load();
    } catch (e: any) { push(e.message, 'error'); }
    finally { setCreating(false); }
  };

  const restore = async (id: number) => {
    if (!confirm('Restore this backup? Current data will be replaced. This cannot be undone.')) return;
    setRestoring(id);
    try {
      await api.post(`/backups/${id}/restore`);
      push('Database restored from backup.');
      load();
    } catch (e: any) { push(e.message, 'error'); }
    finally { setRestoring(null); }
  };

  const upload = async () => {
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await fetch('/api/backups/upload', { method: 'POST', body: fd, credentials: 'include' });
      if (!res.ok) { const err = await res.json(); throw new Error(err.error || 'Upload failed'); }
      push('Backup file uploaded.');
      setFile(null);
      load();
    } catch (e: any) { push(e.message, 'error'); }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-ink-800">Backups</h1>
          <p className="text-sm text-ink-400">Create, upload, download, and restore database backups.</p>
        </div>
        <div className="flex gap-2">
          <label className="btn-secondary cursor-pointer">
            <Upload className="w-4 h-4" /> Upload
            <input type="file" accept=".db,.sqlite" className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </label>
          <button onClick={create} disabled={creating} className="btn-primary"><Plus className="w-4 h-4" /> {creating ? 'Creating…' : 'Backup Now'}</button>
        </div>
      </div>

      {file && (
        <div className="flex items-center justify-between bg-cream-50 rounded-xl p-3 border border-cream-200">
          <span className="text-sm text-ink-600">Selected: {file.name}</span>
          <button onClick={upload} className="btn-primary py-1.5 text-sm">Upload & Restore</button>
        </div>
      )}

      <Card className="overflow-hidden">
        <CardHeader title="Backup History" subtitle="All backups are stored locally on this machine" />
        {loading ? <Loading label="Loading backups…" /> :
          backups.length === 0 ? <EmptyState icon={<HardDrive className="w-8 h-8" />} title="No backups yet" hint="Create your first backup to safeguard your data." /> :
          <div className="divide-y divide-cream-200">
            {backups.map((b) => (
              <div key={b.id} className="flex items-center gap-4 p-4">
                <div className="w-10 h-10 rounded-lg bg-rose-50 flex items-center justify-center text-rose-500 shrink-0">
                  <HardDrive className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-ink-700 truncate">{b.filename}</p>
                  <p className="text-xs text-ink-400">{formatDateTime(b.created_at)} · {formatNumber(b.size)} bytes {b.note ? `· ${b.note}` : ''}</p>
                </div>
                <div className="flex gap-1 shrink-0">
                  <a href={`/api/backups/${b.id}/download`} className="btn-ghost py-1.5 px-2 text-xs"><Download className="w-3.5 h-3.5" /> Download</a>
                  <button onClick={() => restore(b.id)} disabled={restoring === b.id} className="btn-secondary py-1.5 px-2 text-xs">
                    <RotateCcw className="w-3.5 h-3.5" /> {restoring === b.id ? 'Restoring…' : 'Restore'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        }
      </Card>
    </div>
  );
}
