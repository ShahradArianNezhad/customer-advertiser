import { type ApiError, api } from '../api';

export function formatCurrency(amount: number, currency = 'Toman', tomanToRial = '10'): string {
  const num = Number(amount) || 0;
  const sep = num.toLocaleString('en-US', { maximumFractionDigits: 0 });
  if (currency === 'Rial') {
    const rial = num * Number(tomanToRial || 10);
    return `${rial.toLocaleString('en-US', { maximumFractionDigits: 0 })} Rial`;
  }
  return `${sep} Toman`;
}

export function formatNumber(n: number): string {
  return (Number(n) || 0).toLocaleString('en-US');
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

export function daysSince(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  const diff = Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24));
  if (diff <= 0) return 'today';
  if (diff < 30) return `${diff} days ago`;
  if (diff < 365) return `${Math.floor(diff / 30)} months ago`;
  return `${Math.floor(diff / 365)} years ago`;
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return 'Something went wrong.';
}
