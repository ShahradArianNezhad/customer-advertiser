import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Gem, Lock, User as UserIcon } from 'lucide-react';
import { useAuth } from '../auth';
import { useToast } from '../toast';
import { errorMessage } from '../lib/format';
import { BRAND, t } from '../i18n';
import NetworkUrl from '../components/NetworkUrl';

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
      push(t('login.welcomeBack'), 'success');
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
            <p className="font-bold text-ink-800">{BRAND.appName}</p>
            <p className="text-xs text-ink-400">{BRAND.loginTagline}</p>
          </div>
        </div>
        <div>
          <h1 className="text-3xl font-semibold text-ink-800 leading-snug">
            کلینیک زیبایی خود را<br />با وقار و دقت مدیریت کنید.
          </h1>
          <p className="text-ink-500 mt-4 max-w-sm">
            مدیریت مشتریان، پیگیری درمان‌ها، اعطای امتیازات وفاداری و اجرای
            کمپین‌های پیامکی هدفمند — همگی در یک فضای آرام و حرفه‌ای.
          </p>
        </div>
        <p className="text-xs text-ink-300">© ۱۴۰۴ {BRAND.identity} · محلی · داده‌های شما روی همین رایانه باقی می‌مانند.</p>
      </div>

      {/* Right login form */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="lg:hidden flex items-center gap-2.5 mb-8">
            <div className="w-11 h-11 rounded-2xl bg-rose-500 flex items-center justify-center text-white">
              <Gem className="w-6 h-6" />
            </div>
            <p className="font-bold text-ink-800">{BRAND.identity}</p>
          </div>
          <h2 className="text-xl font-semibold text-ink-800">{t('login.signIn')}</h2>
          <p className="text-sm text-ink-400 mt-1">{t('login.subtitle')}</p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="label">{t('login.username')}</label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-ink-300 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  dir="ltr"
                  className="input pr-9 text-left"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="username"
                  autoFocus
                  required
                />
              </div>
            </div>
            <div>
              <label className="label">{t('login.password')}</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-ink-300 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  dir="ltr"
                  type="password"
                  className="input pr-9 text-left"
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
              {loading ? t('login.signingIn') : t('login.signIn')}
            </button>
          </form>

          <p className="text-xs text-ink-400 mt-6 text-center">
            {BRAND.appName} · {BRAND.sidebarTagline}
          </p>

          <NetworkUrl className="mt-4" />
        </div>
      </div>
    </div>
  );
}
