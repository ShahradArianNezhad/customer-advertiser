import { useMemo } from 'react';
import { toPersianDigits, gregorianToJalali, jalaliToGregorian, PERSIAN_MONTHS, todayJalali } from '../lib/jalali';

/**
 * Persian (Jalali/Shamsi) date picker.
 * Stores an ISO `yyyy-mm-dd` value (machine readable, safe for the DB) while
 * displaying and selecting dates in the Jalali calendar with Persian numerals.
 */
export function JalaliDatePicker({
  value,
  onChange,
  minYear,
  maxYear,
  className = '',
  placeholder = 'انتخاب تاریخ…'
}: {
  value?: string | null;
  onChange: (iso: string) => void;
  minYear?: number;
  maxYear?: number;
  className?: string;
  placeholder?: string;
}) {
  const today = todayJalali();
  const selected = useMemo(() => {
    if (!value) return null;
    const iso = value.slice(0, 10);
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (!match) return null;
    return gregorianToJalali(Number(match[1]), Number(match[2]), Number(match[3]));
  }, [value]);

  const year = selected ? selected.jy : today.jy;
  const month = selected ? selected.jm : today.jm;
  const day = selected ? selected.jd : today.jd;

  const min = minYear ?? today.jy - 120;
  const max = maxYear ?? today.jy;
  const years: number[] = [];
  for (let y = max; y >= min; y--) years.push(y);

  const daysInMonth = month <= 6 ? 31 : month <= 11 ? 30 : (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)) || (year % 4 === 33 && year % 100 !== 0) ? 29 : 28;

  const commit = (y: number, m: number, d: number) => {
    const dd = Math.min(d, m <= 6 ? 31 : m <= 11 ? 30 : 29);
    const g = jalaliToGregorian(y, m, dd);
    const iso = `${String(g.getFullYear()).padStart(4, '0')}-${String(g.getMonth() + 1).padStart(2, '0')}-${String(g.getDate()).padStart(2, '0')}`;
    onChange(iso);
  };

  const selCls = 'input w-auto text-center';

  return (
    <div className={`flex items-center gap-2 ${className}`} dir="rtl">
      <select
        className={selCls}
        value={year}
        onChange={(e) => commit(Number(e.target.value), month, day)}
        aria-label="سال"
      >
        {years.map((y) => <option key={y} value={y}>{toPersianDigits(y)}</option>)}
      </select>
      <select
        className={selCls}
        value={month}
        onChange={(e) => commit(year, Number(e.target.value), day)}
        aria-label="ماه"
      >
        {PERSIAN_MONTHS.map((m, i) => <option key={i + 1} value={i + 1}>{m}</option>)}
      </select>
      <select
        className={selCls}
        value={day}
        onChange={(e) => commit(year, month, Number(e.target.value))}
        aria-label="روز"
      >
        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => (
          <option key={d} value={d}>{toPersianDigits(d)}</option>
        ))}
      </select>
      {value && (
        <button
          type="button"
          className="btn-ghost px-2 text-xs"
          onClick={() => onChange('')}
          title={placeholder}
        >
          ×
        </button>
      )}
    </div>
  );
}

/**
 * Jalali date + time picker (24h). Stores an ISO datetime string (UTC).
 */
export function JalaliDateTimePicker({
  value,
  onChange,
  className = ''
}: {
  value?: string | null;
  onChange: (iso: string) => void;
  className?: string;
}) {
  const dt = value ? new Date(value) : null;
  const valid = dt && !isNaN(dt.getTime());
  const hour = valid ? dt.getUTCHours() : 0;
  const minute = valid ? dt.getUTCMinutes() : 0;
  const dateIso = valid
    ? `${String(dt.getUTCFullYear()).padStart(4, '0')}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`
    : '';

  const commitDate = (iso: string) => {
    if (!iso) { onChange(''); return; }
    onChange(`${iso}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00.000Z`);
  };

  const commitTime = (h: number, m: number) => {
    const base = dateIso || new Date().toISOString().slice(0, 10);
    onChange(`${base}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00.000Z`);
  };

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`} dir="rtl">
      <JalaliDatePicker value={dateIso} onChange={commitDate} />
      <select className="input w-auto" value={hour} onChange={(e) => commitTime(Number(e.target.value), minute)} aria-label="ساعت">
        {Array.from({ length: 24 }, (_, i) => i).map((h) => (
          <option key={h} value={h}>{toPersianDigits(String(h).padStart(2, '0'))}</option>
        ))}
      </select>
      <select className="input w-auto" value={minute} onChange={(e) => commitTime(hour, Number(e.target.value))} aria-label="دقیقه">
        {[0, 15, 30, 45].map((m) => (
          <option key={m} value={m}>{toPersianDigits(String(m).padStart(2, '0'))}</option>
        ))}
      </select>
    </div>
  );
}

export default JalaliDatePicker;
