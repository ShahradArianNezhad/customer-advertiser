import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, Users as UsersIcon } from 'lucide-react';
import { api, type User } from '../api';
import { formatDate } from '../lib/format';
import { Card, CardHeader, Loading, EmptyState, Modal } from '../components/ui';
import { useToast } from '../toast';
import { useAuth } from '../auth';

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
      push('User updated.');
    } else {
      await api.post('/users', data);
      push('User created.');
    }
    setShowForm(false); setEditing(null); load();
    refresh();
  };

  const remove = async (id: number) => {
    if (!confirm('Delete this user account?')) return;
    await api.del(`/users/${id}`);
    push('User deleted.'); load(); refresh();
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-ink-800">User Accounts</h1>
          <p className="text-sm text-ink-400">Manage staff access with role-based permissions.</p>
        </div>
        <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn-primary"><Plus className="w-4 h-4" /> Add User</button>
      </div>

      <Card className="overflow-hidden">
        {loading ? <Loading label="Loading users…" /> :
          users.length === 0 ? <EmptyState icon={<UsersIcon className="w-8 h-8" />} title="No users" /> :
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-ink-400 border-b border-cream-200 bg-cream-50/50">
                  <th className="text-left font-medium px-5 py-3">Name</th>
                  <th className="text-left font-medium px-5 py-3">Username</th>
                  <th className="text-left font-medium px-5 py-3">Role</th>
                  <th className="text-left font-medium px-5 py-3">Status</th>
                  <th className="text-left font-medium px-5 py-3">Created</th>
                  <th className="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-cream-50">
                    <td className="px-5 py-3 font-medium text-ink-700">{u.full_name}</td>
                    <td className="px-5 py-3 text-ink-500">{u.username}</td>
                    <td className="px-5 py-3"><span className={`badge ${u.role === 'admin' ? 'badge-tier-Gold' : 'badge-tier-Standard'}`}>{u.role}</span></td>
                    <td className="px-5 py-3"><span className={`badge ${u.active ? 'badge-active' : 'badge-inactive'}`}>{u.active ? 'Active' : 'Inactive'}</span></td>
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
    <Modal open onClose={onClose} title={user ? 'Edit User' : 'Add User'} size="md"
      footer={<><button onClick={onClose} className="btn-secondary">Cancel</button>
        <button onClick={() => onSave({ username, full_name: fullName, role, password: password || undefined, active })} disabled={!username || !fullName} className="btn-primary">Save</button></>}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Full Name</label><input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} /></div>
          <div><label className="label">Username</label><input className="input" value={username} onChange={(e) => setUsername(e.target.value)} disabled={!!user} /></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Role</label>
            <select className="input" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="employee">Employee</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div><label className="label">Status</label>
            <select className="input" value={active ? '1' : '0'} onChange={(e) => setActive(e.target.value === '1')}>
              <option value="1">Active</option>
              <option value="0">Inactive</option>
            </select>
          </div>
        </div>
        <div><label className="label">Password {user ? '(leave blank to keep)' : ''}</label><input type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" /></div>
      </div>
    </Modal>
  );
}
