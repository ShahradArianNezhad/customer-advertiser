import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, Users as UsersIcon } from 'lucide-react';
import { api, type User } from '../api';
import { formatDate } from '../lib/format';
import { Card, CardHeader, Loading, EmptyState, Modal } from '../components/ui';
import { useToast } from '../toast';
import { useAuth } from '../auth';
import { t } from '../i18n';

export default function Users() {
  const { push } = useToast();
  const { refresh } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<User | null>(null);
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    api.get<User[]>('/users')
      .then(setUsers)
      .catch((e) => push(e.message, 'error'))
      .finally(() => setLoading(false));
  }, [push]);

  useEffect(() => { load(); }, [load]);

  const save = async (data: { username: string; full_name: string; role: string; password?: string; active: boolean }) => {
    if (editing) {
      const body: any = { full_name: data.full_name, role: data.role, active: data.active };
      if (data.password) body.password = data.password;
      await api.put(`/users/${editing.id}`, body);
      push(t('toast.userUpdated'));
    } else {
      await api.post('/users', data);
      push(t('toast.userCreated'));
    }
    setShowForm(false); setEditing(null); load();
    refresh();
  };

  const remove = async (id: number) => {
    if (!confirm(t('confirm.deleteUser'))) return;
    await api.del(`/users/${id}`);
    push(t('toast.userDeleted')); load(); refresh();
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-ink-800">{t('users.title')}</h1>
          <p className="text-sm text-ink-400">{t('users.subtitle')}</p>
        </div>
        <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn-primary"><Plus className="w-4 h-4" /> {t('users.addUser')}</button>
      </div>

      <Card className="overflow-hidden">
        {loading ? <Loading label={t('common.loading')} /> :
          users.length === 0 ? <EmptyState icon={<UsersIcon className="w-8 h-8" />} title={t('users.noUsers')} /> :
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[560px] md:min-w-0">
              <thead>
                <tr className="text-xs text-ink-400 border-b border-cream-200 bg-cream-50/50">
                  <th className="text-start font-medium px-5 py-3">{t('users.name')}</th>
                  <th className="text-start font-medium px-5 py-3">{t('users.username')}</th>
                  <th className="text-start font-medium px-5 py-3">{t('users.role')}</th>
                  <th className="text-start font-medium px-5 py-3">{t('users.status')}</th>
                  <th className="text-start font-medium px-5 py-3">{t('users.created')}</th>
                  <th className="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-cream-50">
                    <td className="px-5 py-3 font-medium text-ink-700">{u.full_name}</td>
                    <td className="px-5 py-3 text-ink-500" dir="ltr">{u.username}</td>
                    <td className="px-5 py-3"><span className={`badge ${u.role === 'admin' ? 'badge-tier-Gold' : 'badge-tier-Standard'}`}>{u.role === 'admin' ? t('users.admin') : t('users.employee')}</span></td>
                    <td className="px-5 py-3"><span className={`badge ${u.active ? 'badge-active' : 'badge-inactive'}`}>{u.active ? t('customers.active') : t('customers.inactive')}</span></td>
                    <td className="px-5 py-3 text-ink-500">{formatDate(u.created_at)}</td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => { setEditing(u); setShowForm(true); }} className="text-ink-300 hover:text-rose-500 p-1"><Pencil className="w-4 h-4" /></button>
                        <button onClick={() => remove(u.id)} className="text-ink-300 hover:text-red-500 p-1"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        }
      </Card>

      {showForm && <UserForm user={editing} onClose={() => { setShowForm(false); setEditing(null); }} onSave={save} />}
    </div>
  );
}

function UserForm({ user, onClose, onSave }: {
  user: User | null; onClose: () => void; onSave: (d: any) => void;
}) {
  const [username, setUsername] = useState(user?.username || '');
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [role, setRole] = useState(user?.role || 'employee');
  const [password, setPassword] = useState('');
  const [active, setActive] = useState(user?.active ? true : true);

  return (
    <Modal open onClose={onClose} title={user ? t('users.editUser') : t('users.addUserTitle')} size="md"
      footer={<><button onClick={onClose} className="btn-secondary">{t('common.cancel')}</button>
        <button onClick={() => onSave({ username, full_name: fullName, role, password: password || undefined, active })} disabled={!username || !fullName} className="btn-primary">{t('common.save')}</button></>}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">{t('customers.fullName')}</label><input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} /></div>
          <div><label className="label">{t('users.username')}</label><input className="input" dir="ltr" value={username} onChange={(e) => setUsername(e.target.value)} disabled={!!user} /></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">{t('users.role')}</label>
            <select className="input" value={role} onChange={(e) => setRole(e.target.value as 'admin' | 'employee')}>
              <option value="employee">{t('users.employee')}</option>
              <option value="admin">{t('users.admin')}</option>
            </select>
          </div>
          <div><label className="label">{t('users.status')}</label>
            <select className="input" value={active ? '1' : '0'} onChange={(e) => setActive(e.target.value === '1')}>
              <option value="1">{t('customers.active')}</option>
              <option value="0">{t('customers.inactive')}</option>
            </select>
          </div>
        </div>
        <div><label className="label">{t('users.password')} {user ? t('users.passwordLeaveBlank') : ''}</label>
          <input type="password" className="input" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t('users.passwordHint')} /></div>
      </div>
    </Modal>
  );
}
