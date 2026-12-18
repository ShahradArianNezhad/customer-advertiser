import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, MessageSquare, BookMarked, Settings as SettingsIcon,
  UsersRound, ScrollText, HardDrive, LogOut, Gem, Menu, CalendarDays
} from 'lucide-react';
import { useAuth } from '../auth';
import { useToast } from '../toast';
import { BRAND, t } from '../i18n';
import NetworkUrl from './NetworkUrl';
import { type ReactNode, useState } from 'react';

interface NavItem {
  to: string;
  label: string;
  short?: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
  adminOnly?: boolean;
}

const navItems: NavItem[] = [
  { to: '/', label: t('nav.dashboard'), short: t('nav.dashboard'), icon: LayoutDashboard, end: true },
  { to: '/customers', label: t('nav.customers'), short: t('nav.customers'), icon: Users },
  { to: '/appointments', label: t('nav.appointments'), short: t('nav.appointmentsShort'), icon: CalendarDays },
  { to: '/campaigns', label: t('nav.campaigns'), short: 'کمپین‌ها', icon: MessageSquare },
  { to: '/templates', label: t('nav.templates'), short: 'قالب‌ها', icon: BookMarked },
];

const adminItems: NavItem[] = [
  { to: '/settings', label: t('nav.settings'), icon: SettingsIcon, adminOnly: true },
  { to: '/users', label: t('nav.users'), icon: UsersRound, adminOnly: true },
  { to: '/audit', label: t('nav.audit'), icon: ScrollText, adminOnly: true },
  { to: '/backups', label: t('nav.backups'), icon: HardDrive, adminOnly: true },
];

const linkClass = (isActive: boolean) =>
  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
    isActive
      ? 'bg-rose-500 text-white'
      : 'text-ink-500 hover:bg-cream-100 hover:text-ink-700'
  }`;

export default function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    push(t('login.loggedOut'), 'info');
    navigate('/login');
  };

  const isAdmin = user?.role === 'admin';
  const items = [...navItems, ...adminItems.filter((i) => !i.adminOnly || isAdmin)];

  // First character of the (possibly Persian) name for the avatar.
  const initial = (user?.full_name && user.full_name.trim().charAt(0)) || 'ک';

  // On mobile the document scrolls natively (min-h-screen); on desktop the
  // shell is fixed to the viewport and the main column scrolls internally.
  return (
    <div className="flex min-h-screen md:h-screen md:overflow-hidden flex-col md:flex-row">
      {/* Sidebar (desktop only) */}
      <aside className="hidden md:flex w-60 shrink-0 bg-cream-50 border-s border-cream-200 flex-col">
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
              className={({ isActive }) => linkClass(isActive)}
            >
              <item.icon className="w-5 h-5 shrink-0" />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="px-3 py-4 border-t border-cream-200">
          <NetworkUrl variant="compact" className="px-2 pb-3" />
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
      <main className="flex-1 min-w-0 md:overflow-y-auto pb-24 md:pb-0 scroll-area">
        <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">{children}</div>
      </main>

      {/* Bottom navigation (mobile only) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-cream-50/95 backdrop-blur border-t border-cream-200 pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-5 h-16">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium leading-tight text-center transition-colors ${
                  isActive ? 'text-rose-500' : 'text-ink-400'
                }`
              }
            >
              <item.icon className="w-5 h-5" />
              <span className="truncate max-w-full">{item.short || item.label}</span>
            </NavLink>
          ))}
          <button
            onClick={() => setMenuOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium leading-tight text-center text-ink-400"
          >
            <Menu className="w-5 h-5" />
            <span>{t('nav.menu')}</span>
          </button>
        </div>
      </nav>

      {/* Slide-up drawer (mobile only) — full menu + sign out */}
      {menuOpen && (
        <div className="md:hidden fixed inset-0 z-40">
          <div
            className="absolute inset-0 bg-ink-900/40 backdrop-blur-[1px]"
            onClick={() => setMenuOpen(false)}
          />
          <div className="absolute bottom-0 inset-x-0 bg-cream-50 rounded-t-2xl shadow-pop border-t border-cream-200 animate-slide-up pb-[env(safe-area-inset-bottom)] max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-3 border-b border-cream-200 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-rose-500 flex items-center justify-center text-white">
                  <Gem className="w-4 h-4" />
                </div>
                <p className="font-semibold text-ink-800 text-sm">{BRAND.identity}</p>
              </div>
              <button onClick={() => setMenuOpen(false)} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
            </div>

            <nav className="p-3 space-y-1 overflow-y-auto">
              {items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) => linkClass(isActive)}
                >
                  <item.icon className="w-5 h-5 shrink-0" />
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <div className="px-3 pb-4 pt-1 border-t border-cream-200 shrink-0">
              <NetworkUrl variant="compact" className="px-2 pb-2" />
              <div className="flex items-center gap-2.5 px-2 py-2">
                <div className="w-8 h-8 rounded-full bg-rose-200 flex items-center justify-center text-rose-600 font-semibold text-sm">
                  {initial}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-ink-700 truncate">{user?.full_name}</p>
                  <p className="text-[10px] text-ink-400">{t(`users.${user?.role === 'admin' ? 'admin' : 'employee'}`)}</p>
                </div>
              </div>
              <button
                onClick={() => { setMenuOpen(false); handleLogout(); }}
                className="w-full flex items-center gap-2 px-3 py-2 mt-1 rounded-xl text-sm text-ink-400 hover:bg-cream-100 hover:text-red-500 transition-colors"
              >
                <LogOut className="w-4 h-4" /> {t('nav.signOut')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
