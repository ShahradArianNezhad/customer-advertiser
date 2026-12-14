import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, BookMarked, Eye } from 'lucide-react';
import { api, type Template } from '../api';
import { formatDateTime } from '../lib/format';
import { Card, CardHeader, Loading, EmptyState, Modal } from '../components/ui';
import { useToast } from '../toast';

const PLACEHOLDERS = [
  { token: '{name}', desc: 'Customer full name' },
  { token: '{points}', desc: 'Current loyalty points' },
  { token: '{tier}', desc: 'Loyalty tier name' },
  { token: '{total_spent}', desc: 'Total amount spent' },
  { token: '{last_visit}', desc: 'Date of last visit' },
];

export default function Templates() {
  const { push } = useToast();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Template | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [preview, setPreview] = useState<Template | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    api.get<Template[]>('/templates')
      .then(setTemplates)
      .catch((e) => push(e.message, 'error'))
      .finally(() => setLoading(false));
  }, [push]);

  useEffect(() => { load(); }, [load]);

  const save = async (name: string, content: string) => {
    if (editing) {
      await api.put(`/templates/${editing.id}`, { name, content });
      push('Template updated.');
    } else {
      await api.post('/templates', { name, content });
      push('Template saved.');
    }
    setShowForm(false); setEditing(null); load();
  };

  const remove = async (id: number) => {
    if (!confirm('Delete this template?')) return;
    await api.del(`/templates/${id}`);
    push('Template deleted.'); load();
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-ink-800">Message Templates</h1>
          <p className="text-sm text-ink-400">Reusable SMS templates with personalization placeholders.</p>
        </div>
        <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn-primary"><Plus className="w-4 h-4" /> New Template</button>
      </div>

      {/* Placeholder reference */}
      <Card className="p-4">
        <p className="text-xs font-medium text-ink-500 mb-2">Available placeholders:</p>
        <div className="flex flex-wrap gap-2">
          {PLACEHOLDERS.map((p) => (
            <span key={p.token} className="badge badge-tier-Standard cursor-help" title={p.desc}>
              <code className="text-rose-500">{p.token}</code>
              <span className="text-ink-400">· {p.desc}</span>
            </span>
          ))}
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? <Loading label="Loading templates…" /> :
          templates.length === 0 ? <EmptyState icon={<BookMarked className="w-8 h-8" />} title="No templates yet" hint="Create a reusable message template." /> :
          <div className="divide-y divide-cream-200">
            {templates.map((t) => (
              <div key={t.id} className="flex items-start gap-4 p-4">
                <div className="w-10 h-10 rounded-lg bg-rose-50 flex items-center justify-center text-rose-500 shrink-0">
                  <BookMarked className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-ink-700">{t.name}</p>
                    <span className="text-xs text-ink-400">{formatDateTime(t.created_at)}</span>
                  </div>
                  <p className="text-sm text-ink-500 mt-1 whitespace-pre-wrap">{t.content}</p>
                </div>
                <div className="flex gap-1 shrink-0">
                  <button onClick={() => setPreview(t)} className="text-ink-300 hover:text-rose-500 p-1"><Eye className="w-4 h-4" /></button>
                  <button onClick={() => { setEditing(t); setShowForm(true); }} className="text-ink-300 hover:text-rose-500 p-1"><Pencil className="w-4 h-4" /></button>
                  <button onClick={() => remove(t.id)} className="text-ink-300 hover:text-red-500 p-1"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            ))}
          </div>
        }
      </Card>

      {showForm && <TemplateForm template={editing} onClose={() => { setShowForm(false); setEditing(null); }} onSave={save} />}
      {preview && <PreviewModal template={preview} onClose={() => setPreview(null)} />}
    </div>
  );
}

function TemplateForm({ template, onClose, onSave }: {
  template: Template | null; onClose: () => void; onSave: (name: string, content: string) => void;
}) {
  const [name, setName] = useState(template?.name || '');
  const [content, setContent] = useState(template?.content || '');

  return (
    <Modal open onClose={onClose} title={template ? 'Edit Template' : 'New Template'} size="md"
      footer={<><button onClick={onClose} className="btn-secondary">Cancel</button><button onClick={() => onSave(name, content)} disabled={!name.trim()} className="btn-primary">Save</button></>}>
      <div className="space-y-4">
        <div><label className="label">Template Name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Loyalty Reminder" autoFocus /></div>
        <div>
          <label className="label">Message Content</label>
          <textarea className="input" rows={6} value={content} onChange={(e) => setContent(e.target.value)}
            placeholder="Hello {name}! You have {points} points as a {tier} member." />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {PLACEHOLDERS.map((p) => (
              <button key={p.token} onClick={() => setContent((c) => c + p.token)}
                className="text-xs bg-cream-100 hover:bg-rose-50 hover:text-rose-500 rounded-lg px-2 py-1 text-ink-500 transition-colors">
                <code>{p.token}</code>
              </button>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}

function PreviewModal({ template, onClose }: { template: Template; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} title="Template Preview" size="md"
      footer={<button onClick={onClose} className="btn-secondary">Close</button>}>
      <div className="space-y-3">
        <div className="bg-cream-50 rounded-xl p-4 border border-cream-200">
          <p className="text-xs text-ink-400 mb-1">Sample (with placeholder values):</p>
          <p className="text-sm text-ink-700 whitespace-pre-wrap">
            {template.content
              .replace('{name}', 'Sarah Ahmadi')
              .replace('{points}', '125')
              .replace('{tier}', 'Gold')
              .replace('{total_spent}', '25,000,000 Toman')
              .replace('{last_visit}', '2026-12-01')}
          </p>
        </div>
        <div className="text-xs text-ink-400">The actual message is personalized per recipient using their real data.</div>
      </div>
    </Modal>
  );
}
