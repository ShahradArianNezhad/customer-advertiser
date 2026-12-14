// Jalali (Shamsi) calendar conversion + Persian numeral helpers.
// Display uses the Jalali calendar; the backend keeps ISO (machine) dates.
// Conversion is pure and does not touch the database or business logic.

export const PERSIAN_MONTHS = [
  'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'
];

export const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/[0-9]/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

function mod(a: number, b: number): number {
  return ((a % b) + b) % b;
}

export interface JalaliDate {
  jy: number;
  jm: number;
  jd: number;
}

// Gregorian (civil) -> Jalali. Standard g_d_m algorithm (widely used, accurate).
export function gregorianToJalali(gy: number, gm: number, gd: number): JalaliDate {
  const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  let jy = gy <= 1600 ? 0 : 979;
  gy -= gy <= 1600 ? 621 : 1600;
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days =
    365 * gy +
    Math.floor((gy2 + 3) / 4) -
    Math.floor((gy2 + 99) / 100) +
    Math.floor((gy2 + 399) / 400) -
    80 +
    gd +
    g_d_m[gm - 1];
  jy += 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  let jm: number;
  let jd: number;
  if (days < 186) {
    jm = 1 + Math.floor(days / 31);
    jd = 1 + (days % 31);
  } else {
    jm = 7 + Math.floor((days - 186) / 30);
    jd = 1 + ((days - 186) % 30);
  }
  return { jy, jm, jd };
}

// --- Inverse: Jalali -> Gregorian (Reingold & Dershowitz arithmetic Persian) ---

function persianToFixed(jy: number, jm: number, jd: number): number {
  const y = jy - (jy >= 0 ? 474 : 473);
  const year = 474 + mod(y, 2820);
  const month = jm <= 7 ? (jm - 1) * 31 : (jm - 1) * 30 + 6;
  return (
    jd +
    month +
    Math.floor((year * 682 - 110) / 2816) +
    (year - 1) * 365 +
    Math.floor(y / 2820) * 1029983 +
    1948320
  );
}

function gregorianFromFixed(date: number): { gy: number; gm: number; gd: number } {
  const a = date + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = 100 * b + d - 4800 + Math.floor(m / 10);
  return { gy: year, gm: month, gd: day };
}

export function jalaliToGregorian(jy: number, jm: number, jd: number): Date {
  const fixed = persianToFixed(jy, jm, jd);
  const g = gregorianFromFixed(fixed);
  return new Date(g.gy, g.gm - 1, g.gd);
}

// True for Jalali leap years (Esfand has 30 days).
export function isJalaliLeap(jy: number): boolean {
  const r = persianToFixed(jy + 1, 1, 1) - persianToFixed(jy, 1, 1);
  return r === 366;
}

export function daysInJalaliMonth(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeap(jy) ? 30 : 29;
}

// --- Formatting helpers ---

// Convert an ISO string (or Date) into a Jalali date, or null if invalid/empty.
export function isoToJalali(iso: string | null | undefined): JalaliDate | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  return gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

// Render an ISO date as a Persian date string: "۲۳ شهریور ۱۴۰۴"
export function formatJalaliDate(iso: string | null | undefined): string {
  const j = isoToJalali(iso);
  if (!j) return '—';
  return `${toPersianDigits(j.jd)} ${PERSIAN_MONTHS[j.jm - 1]} ${toPersianDigits(j.jy)}`;
}

// Render an ISO date+time as a Persian date/time string.
export function formatJalaliDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  const hh = toPersianDigits(String(d.getHours()).padStart(2, '0'));
  const mm = toPersianDigits(String(d.getMinutes()).padStart(2, '0'));
  const datePart = formatJalaliDate(iso);
  return `${datePart} · ${hh}:${mm}`;
}

// Convert a Jalali date to an ISO date string (YYYY-MM-DD), for storage.
export function jalaliToISO(jy: number, jm: number, jd: number): string {
  const g = jalaliToGregorian(jy, jm, jd);
  const y = g.getFullYear();
  const m = String(g.getMonth() + 1).padStart(2, '0');
  const d = String(g.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Today's Jalali date as { jy, jm, jd }.
export function todayJalali(): JalaliDate {
  const now = new Date();
  return gregorianToJalali(now.getFullYear(), now.getMonth() + 1, now.getDate());
}
