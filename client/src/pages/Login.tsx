import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Gem, Lock, User as UserIcon } from 'lucide-react';
import { useAuth } from '../auth';
import { useToast } from '../toast';
import { errorMessage } from '../lib/format';

export default function Login() {
  const { login } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(username.trim(), password);
      push('Welcome back!', 'success');
      navigate('/');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left brand panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-rose-50 via-cream-50 to-cream-200 flex-col justify-between p-12">
        <div className="flex items-center gap-2.5">
          <div className="w-11 h-11 rounded-2xl bg-rose-500 flex items-center justify-center text-white">
            <Gem className="w-6 h-6" />
          </div>
          <div>
            <p className="font-bold text-ink-800">Ziba Beauty Clinic</p>
            <p className="text-xs text-ink-400">CRM & Loyalty Management</p>
          </div>
        </div>
        <div>
          <h1 className="text-3xl font-semibold text-ink-800 leading-snug">
            Run your clinic with<br />elegance and precision.
          </h1>
          <p className="text-ink-400 mt-4 max-w-sm">
            Manage customers, track treatments, automate loyalty rewards,
            and run targeted SMS campaigns — all from one calm, professional workspace.
          </p>
        </div>
        <p className="text-xs text-ink-300">© 2026 Ziba Clinic · Local-first · Your data stays on this computer.</p>
      </div>

      {/* Right login form */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="lg:hidden flex items-center gap-2.5 mb-8">
            <div className="w-11 h-11 rounded-2xl bg-rose-500 flex items-center justify-center text-white">
              <Gem className="w-6 h-6" />
            </div>
            <p className="font-bold text-ink-800">Ziba Clinic CRM</p>
          </div>
          <h2 className="text-xl font-semibold text-ink-800">Sign in</h2>
          <p className="text-sm text-ink-400 mt-1">Enter your account credentials to continue.</p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="label">Username</label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-ink-300 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  className="input pl-9"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin"
                  autoFocus
                  required
                />
              </div>
            </div>
            <div>
              <label className="label">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-ink-300 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  className="input pl-9"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                />
              </div>
            </div>

            {error && (
              <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                {error}
              </div>
            )}

            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <p className="text-xs text-ink-400 mt-6 text-center">
            Default credentials: <span className="font-medium text-ink-500">admin / admin123</span>
          </p>
        </div>
      </div>
    </div>
  );
}
