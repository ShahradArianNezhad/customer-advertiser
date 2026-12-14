import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, BookMarked, Eye } from 'lucide-react';
import { api, type Template } from '../api';
import { formatDateTime } from '../lib/format';
import { formatJalaliDate } from '../lib/jalali';
import { Card, CardHeader, Loading, EmptyState, Modal } from '../components/ui';
import { useToast } from '../toast';
import { t } from '../i18n';

const PLACEHOLDERS = [
  { token: '{name}', desc: t('ph.name') },
  { token: '{points}', desc: t('ph.points') },
  { token: '{tier}', desc: t('ph.tier') },
  { token: '{total_spent}', desc: t('ph.total_spent') },
  { token: '{last_visit}', desc: t('ph.last_visit') },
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
      push(t('toast.templateUpdated'));
    } else {
      await api.post('/templates', { name, content });
      push(t('toast.templateSaved'));
    }
    setShowForm(false); setEditing(null); load();
  };

  const remove = async (id: number) => {
    if (!confirm(t('confirm.deleteTemplate'))) return;
    await api.del(`/templates/${id}`);
    push(t('toast.templateDeleted')); load();
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-ink-800">{t('templates.title')}</h1>
          <p className="text-sm text-ink-400">{t('templates.subtitle')}</p>
        </div>
        <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn-primary"><Plus className="w-4 h-4" /> {t('templates.newTemplate')}</button>
      </div>

      {/* Placeholder reference */}
      <Card className="p-4">
        <p className="text-xs font-medium text-ink-500 mb-2">{t('templates.availablePlaceholders')}</p>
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
        {loading ? <Loading label={t('common.loading')} /> :
          templates.length === 0 ? <EmptyState icon={<BookMarked className="w-8 h-8" />} title={t('templates.noTemplates')} hint={t('templates.createReusable')} /> :
          <div className="divide-y divide-cream-200">
            {templates.map((tpl) => (
              <div key={tpl.id} className="flex items-start gap-4 p-4">
                <div className="w-10 h-10 rounded-lg bg-rose-50 flex items-center justify-center text-rose-500 shrink-0">
                  <BookMarked className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-ink-700">{tpl.name}</p>
                    <span className="text-xs text-ink-400">{formatDateTime(tpl.created_at)}</span>
                  </div>
                  <p className="text-sm text-ink-500 mt-1 whitespace-pre-wrap">{tpl.content}</p>
                </div>
                <div className="flex gap-1 shrink-0">
                  <button onClick={() => setPreview(tpl)} className="text-ink-300 hover:text-rose-500 p-1"><Eye className="w-4 h-4" /></button>
                  <button onClick={() => { setEditing(tpl); setShowForm(true); }} className="text-ink-300 hover:text-rose-500 p-1"><Pencil className="w-4 h-4" /></button>
                  <button onClick={() => remove(tpl.id)} className="text-ink-300 hover:text-red-500 p-1"><Trash2 className="w-4 h-4" /></button>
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
    <Modal open onClose={onClose} title={template ? t('templates.editTemplate') : t('templates.newTemplateTitle')} size="md"
      footer={<><button onClick={onClose} className="btn-secondary">{t('common.cancel')}</button><button onClick={() => onSave(name, content)} disabled={!name.trim()} className="btn-primary">{t('common.save')}</button></>}>
      <div className="space-y-4">
        <div><label className="label">{t('templates.templateName')}</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('templates.namePlaceholder')} autoFocus /></div>
        <div>
          <label className="label">{t('templates.messageContent')}</label>
          <textarea className="input" rows={6} value={content} onChange={(e) => setContent(e.target.value)}
            placeholder={t('templates.contentPlaceholder')} />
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
    <Modal open onClose={onClose} title={t('templates.templatePreview')} size="md"
      footer={<button onClick={onClose} className="btn-secondary">{t('common.close')}</button>}>
      <div className="space-y-3">
        <div className="bg-cream-50 rounded-xl p-4 border border-cream-200">
          <p className="text-xs text-ink-400 mb-1">{t('templates.sampleWithValues')}</p>
          <p className="text-sm text-ink-700 whitespace-pre-wrap">
            {template.content
              .replace('{name}', 'سارا احمدی')
              .replace('{points}', '۱۲۵')
              .replace('{tier}', t('tier.Gold'))
              .replace('{total_spent}', '۲۵,۰۰۰,۰۰۰ تومان')
              .replace('{last_visit}', formatJalaliDate('2026-12-01'))}
          </p>
        </div>
        <div className="text-xs text-ink-400">{t('templates.actualPersonalized')}</div>
      </div>
    </Modal>
  );
}
