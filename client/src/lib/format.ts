import { ApiError, api } from '../api';
import { formatJalaliDate, formatJalaliDateTime, toPersianDigits } from './jalali';

// Format a monetary amount in Toman (default) or Rial with Persian numerals.
export function formatCurrency(amount: number, currency = 'Toman', tomanToRial = '10'): string {
  const num = Number(amount) || 0;
  if (currency === 'Rial') {
    const rial = num * Number(tomanToRial || 10);
    return `${toPersianDigits(Math.round(rial).toLocaleString('en-US', { maximumFractionDigits: 0 }))} ریال`;
  }
  // Default: Toman
  const sep = Math.round(num).toLocaleString('en-US', { maximumFractionDigits: 0 });
  return `${toPersianDigits(sep)} تومان`;
}

// Format a count/number with Persian numerals.
export function formatNumber(n: number): string {
  return toPersianDigits((Number(n) || 0).toLocaleString('en-US'));
}

// Format an ISO date as a Persian (Jalali) date.
export function formatDate(iso: string | null | undefined): string {
  return formatJalaliDate(iso);
}

// Format an ISO date+time as a Persian date/time.
export function formatDateTime(iso: string | null | undefined): string {
  return formatJalaliDateTime(iso);
}

// Human-friendly "time since" in Persian.
export function daysSince(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  const diff = Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24));
  if (diff <= 0) return 'امروز';
  if (diff < 30) return `${toPersianDigits(diff)} روز پیش`;
  if (diff < 365) return `${toPersianDigits(Math.floor(diff / 30))} ماه پیش`;
  return `${toPersianDigits(Math.floor(diff / 365))} سال پیش`;
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return 'مشکلی پیش آمد. لطفاً دوباره تلاش کنید.';
}
