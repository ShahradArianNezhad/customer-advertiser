import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import { ToastProvider } from './toast';
import Layout from './components/Layout';
import { Loading } from './components/ui';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Customers from './pages/Customers';
import CustomerDetail from './pages/CustomerDetail';
import Campaigns from './pages/Campaigns';
import Templates from './pages/Templates';
import Settings from './pages/Settings';
import Users from './pages/Users';
import Audit from './pages/Audit';
import Backups from './pages/Backups';
import Appointments from './pages/Appointments';
import { BRAND, t } from './i18n';
import type { ReactNode } from 'react';

function BrandedSplash({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center justify-center h-screen gap-4">
      <div className="w-14 h-14 rounded-2xl bg-rose-500 flex items-center justify-center text-white animate-pulse-soft">
        <span className="text-xl font-bold">{BRAND.identity.charAt(0)}</span>
      </div>
      <p className="font-semibold text-ink-700">{BRAND.appName}</p>
      <Loading label={label} />
    </div>
  );
}

function RequireAuth({ children, admin }: { children: ReactNode; admin?: boolean }) {
  const { user, loading } = useAuth();
  if (loading) return <BrandedSplash label={t('auth.checking')} />;
  if (!user) return <Navigate to="/login" replace />;
  if (admin && user.role !== 'admin') return <Navigate to="/" replace />;
  return <Layout>{children}</Layout>;
}

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) return <BrandedSplash label={t('auth.loadingApp')} />;

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/" element={<RequireAuth><Dashboard /></RequireAuth>} />
      <Route path="/customers" element={<RequireAuth><Customers /></RequireAuth>} />
      <Route path="/appointments" element={<RequireAuth><Appointments /></RequireAuth>} />
      <Route path="/customers/:id" element={<RequireAuth><CustomerDetail /></RequireAuth>} />
      <Route path="/campaigns" element={<RequireAuth><Campaigns /></RequireAuth>} />
      <Route path="/templates" element={<RequireAuth><Templates /></RequireAuth>} />
      <Route path="/settings" element={<RequireAuth admin><Settings /></RequireAuth>} />
      <Route path="/users" element={<RequireAuth admin><Users /></RequireAuth>} />
      <Route path="/audit" element={<RequireAuth admin><Audit /></RequireAuth>} />
      <Route path="/backups" element={<RequireAuth admin><Backups /></RequireAuth>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <AppRoutes />
      </ToastProvider>
    </AuthProvider>
  );
}
