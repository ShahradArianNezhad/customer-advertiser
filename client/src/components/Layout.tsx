import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, MessageSquare, BookMarked, Settings as SettingsIcon,
  UsersRound, ScrollText, HardDrive, LogOut, Gem
} from 'lucide-react';
import { useAuth } from '../auth';
import { useToast } from '../toast';
import { BRAND, t } from '../i18n';
import { type ReactNode } from 'react';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
  adminOnly?: boolean;
}

const navItems: NavItem[] = [
  { to: '/', label: t('nav.dashboard'), icon: LayoutDashboard, end: true },
  { to: '/customers', label: t('nav.customers'), icon: Users },
  { to: '/campaigns', label: t('nav.campaigns'), icon: MessageSquare },
  { to: '/templates', label: t('nav.templates'), icon: BookMarked },
];

const adminItems: NavItem[] = [
  { to: '/settings', label: t('nav.settings'), icon: SettingsIcon, adminOnly: true },
  { to: '/users', label: t('nav.users'), icon: UsersRound, adminOnly: true },
  { to: '/audit', label: t('nav.audit'), icon: ScrollText, adminOnly: true },
  { to: '/backups', label: t('nav.backups'), icon: HardDrive, adminOnly: true },
];

export default function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    push(t('login.loggedOut'), 'info');
    navigate('/login');
  };

  const isAdmin = user?.role === 'admin';
  const items = [...navItems, ...adminItems.filter((i) => !i.adminOnly || isAdmin)];

  // First character of the (possibly Persian) name for the avatar.
  const initial = (user?.full_name && user.full_name.trim().charAt(0)) || 'ک';

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="w-60 shrink-0 bg-cream-50 border-s border-cream-200 flex flex-col">
        <div className="flex items-center gap-2.5 px-5 h-16 border-b border-cream-200">
          <div className="w-9 h-9 rounded-xl bg-rose-500 flex items-center justify-center text-white font-bold">
            <Gem className="w-5 h-5" />
          </div>
          <div>
            <p className="font-semibold text-ink-800 leading-tight">{BRAND.identity}</p>
            <p className="text-[10px] text-ink-400 leading-tight">{BRAND.sidebarTagline}</p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-rose-500 text-white'
                    : 'text-ink-500 hover:bg-cream-100 hover:text-ink-700'
                }`
              }
            >
              <item.icon className="w-4.5 h-4.5 shrink-0" />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="px-3 py-4 border-t border-cream-200">
          <div className="flex items-center gap-2.5 px-2 py-2">
            <div className="w-8 h-8 rounded-full bg-rose-200 flex items-center justify-center text-rose-600 font-semibold text-sm">
              {initial}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-ink-700 truncate">{user?.full_name}</p>
              <p className="text-[10px] text-ink-400">{t(`users.${user?.role === 'admin' ? 'admin' : 'employee'}`)}</p>
            </div>
          </div>
          <button onClick={handleLogout} className="w-full flex items-center gap-2 px-3 py-2 mt-1 rounded-xl text-sm text-ink-400 hover:bg-cream-100 hover:text-red-500 transition-colors">
            <LogOut className="w-4 h-4" /> {t('nav.signOut')}
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-7xl mx-auto p-6 lg:p-8">{children}</div>
      </main>
    </div>
  );
}
