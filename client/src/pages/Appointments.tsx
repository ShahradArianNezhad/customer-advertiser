import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, Plus, X, Check, Phone, Trash2 } from 'lucide-react';
import { t } from '../i18n';

type Appointment = {
  id: number;
  customer_id: number;
  date: string;
  start_time: string;
  duration: number;
  service: string;
  notes: string;
  status: string;
  customer_name: string;
  customer_phone: string;
};
type Customer = { id: number; full_name: string; phone: string };

const pad = (n: number) => String(n).padStart(2, '0');
const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const faNumber = (value: number) => new Intl.NumberFormat('fa-IR').format(value);
const faDigits = (value: string | number) => String(value).replace(/[0-9]/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);
const fmt = (d: Date, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('fa-IR-u-ca-persian', opts).format(d);
const statuses: Record<string, { label: string; cls: string }> = {
  booked: { label: t('appointments.status.booked'), cls: 'bg-sky-50 text-sky-700' },
  confirmed: { label: t('appointments.status.confirmed'), cls: 'bg-violet-50 text-violet-700' },
  completed: { label: t('appointments.status.completed'), cls: 'bg-emerald-50 text-emerald-700' },
  cancelled: { label: t('appointments.status.cancelled'), cls: 'bg-slate-100 text-slate-500' },
  no_show: { label: t('appointments.status.no_show'), cls: 'bg-rose-50 text-rose-700' },
};

export default function Appointments() {
  const [selected, setSelected] = useState(() => new Date());
  const [mode, setMode] = useState<'day' | 'week'>('week');
  const [items, setItems] = useState<Appointment[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const weekStart = useMemo(() => {
    const d = new Date(selected);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    d.setHours(0, 0, 0, 0);
    return d;
  }, [selected]);
  const days = useMemo(
    () => mode === 'day'
      ? [new Date(selected)]
      : Array.from({ length: 7 }, (_, i) => {
          const d = new Date(weekStart);
          d.setDate(d.getDate() + i);
          return d;
        }),
    [mode, selected, weekStart],
  );
  const from = dateKey(days[0]);
  const to = dateKey(days[days.length - 1]);

  const load = useCallback(async () => {
    try {
      const [a, c] = await Promise.all([
        api.get<{ appointments: Appointment[] }>(`/appointments?from=${from}&to=${to}`),
        api.get<any>('/customers?limit=500'),
      ]);
      setItems(a.appointments);
      setCustomers(c.customers || []);
    } catch (e: any) {
      setError(e.message);
    }
  }, [from, to]);
  useEffect(() => { load(); }, [load]);

  const shift = (step: number) => {
    const d = new Date(selected);
    d.setDate(d.getDate() + step * (mode === 'day' ? 1 : 7));
    setSelected(d);
  };
  const today = dateKey(new Date());
  const dayItems = (key: string) => items.filter((item) => item.date === key);

  const create = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const fd = new FormData(e.currentTarget);
    try {
      await api.post('/appointments', {
        customer_id: Number(fd.get('customer_id')),
        date: fd.get('date'),
        start_time: fd.get('start_time'),
        duration: Number(fd.get('duration')),
        service: fd.get('service'),
        notes: fd.get('notes'),
      });
      setOpen(false);
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = async (id: number, status: string) => {
    try {
      await api.put(`/appointments/${id}`, { status });
    } catch {
      await api.post(`/appointments/${id}/status`, { status });
    }
    await load();
  };

  const rangeLabel = mode === 'day'
    ? fmt(selected, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    : `${fmt(weekStart, { day: 'numeric', month: 'short' })} – ${fmt(days[6], { day: 'numeric', month: 'short', year: 'numeric' })}`;
  const inViewLabel = items.length === 1
    ? t('appointments.oneInView')
    : t('appointments.inView', { n: faNumber(items.length) });

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-sm text-rose-500 font-medium">{t('appointments.eyebrow')}</p>
          <h1 className="text-3xl font-semibold text-ink-800 mt-1">{t('appointments.title')}</h1>
          <p className="text-ink-400 mt-1">{t('appointments.subtitle')}</p>
        </div>
        <button
          onClick={() => { setError(''); setOpen(true); }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-500 px-4 py-3 text-white font-medium hover:bg-rose-600"
        >
          <Plus size={18} />{t('appointments.book')}
        </button>
      </header>

      <section className="rounded-2xl bg-white border border-cream-200 shadow-sm overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-4 sm:p-5 border-b border-cream-100">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 shrink-0 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center">
              <CalendarDays size={20} />
            </div>
            <div className="min-w-0">
              <h2 className="font-semibold text-ink-800">{rangeLabel}</h2>
              <p className="text-sm text-ink-400">{inViewLabel}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => setSelected(new Date())} className="rounded-lg border border-cream-200 px-3 py-2 text-sm text-ink-600 hover:bg-cream-50">
              {t('appointments.today')}
            </button>
            <button onClick={() => shift(-1)} aria-label="هفته یا روز قبل" className="p-2 rounded-lg border border-cream-200 hover:bg-cream-50">
              <ChevronRight size={18} />
            </button>
            <button onClick={() => shift(1)} aria-label="هفته یا روز بعد" className="p-2 rounded-lg border border-cream-200 hover:bg-cream-50">
              <ChevronLeft size={18} />
            </button>
            <div className="flex rounded-lg bg-cream-100 p-1">
              <button onClick={() => setMode('week')} className={`px-3 py-1.5 rounded-md text-sm ${mode === 'week' ? 'bg-white shadow-sm text-ink-800' : 'text-ink-500'}`}>
                {t('appointments.week')}
              </button>
              <button onClick={() => setMode('day')} className={`px-3 py-1.5 rounded-md text-sm ${mode === 'day' ? 'bg-white shadow-sm text-ink-800' : 'text-ink-500'}`}>
                {t('appointments.day')}
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-7 border-b border-cream-100">
          {days.map((d) => (
            <button
              key={dateKey(d)}
              onClick={() => { setSelected(d); setMode('day'); }}
              className={`min-w-0 px-1 sm:px-3 py-3 text-center border-l last:border-l-0 border-cream-100 ${dateKey(d) === today ? 'bg-rose-50/70' : ''}`}
            >
              <span className="block text-[10px] sm:text-xs text-ink-400">{fmt(d, { weekday: 'short' })}</span>
              <span className={`inline-flex mt-1 w-8 h-8 items-center justify-center rounded-full text-sm font-semibold ${dateKey(d) === dateKey(selected) ? 'bg-rose-500 text-white' : 'text-ink-700'}`}>
                {fmt(d, { day: 'numeric' })}
              </span>
              <span className="block mt-1 h-1.5">
                {dayItems(dateKey(d)).length > 0 && <i className="inline-block w-1.5 h-1.5 rounded-full bg-rose-400" />}
              </span>
            </button>
          ))}
        </div>

        <div className="p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-ink-800">{mode === 'day' ? t('appointments.dailyTimeline') : t('appointments.weekOverview')}</h3>
              <p className="text-xs text-ink-400 mt-1">{t('appointments.chronological')}</p>
            </div>
            <span className="text-xs text-ink-400 inline-flex gap-1 items-center"><Clock3 size={14} />{t('appointments.localTime')}</span>
          </div>

          {mode === 'week' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
              {days.map((d) => {
                const key = dateKey(d);
                const appointments = dayItems(key);
                return (
                  <div key={key} className="min-h-36 rounded-xl bg-cream-50/70 p-3 border border-cream-100">
                    <button onClick={() => { setSelected(d); setMode('day'); }} className="flex justify-between w-full text-sm font-medium text-ink-700 mb-3">
                      <span>{fmt(d, { weekday: 'short' })}</span><span>{faNumber(appointments.length)}</span>
                    </button>
                    {appointments.length ? appointments.map((a) => (
                      <button key={a.id} onClick={() => { setSelected(d); setMode('day'); }} className="w-full text-right rounded-lg bg-white border border-rose-100 p-2 mb-2 hover:border-rose-300">
                        <span className="block text-xs font-semibold text-rose-600">{faDigits(a.start_time)} · {faNumber(a.duration)} {t('appointments.minuteUnit')}</span>
                        <span className="block truncate text-xs text-ink-700 mt-1">{a.customer_name}</span>
                        <span className="block truncate text-[11px] text-ink-400">{a.service}</span>
                      </button>
                    )) : <p className="text-xs text-ink-300 py-2">{t('appointments.noAppointments')}</p>}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="relative" dir="ltr">
              {Array.from({ length: 13 }, (_, i) => i + 8).map((hour) => (
                <div key={hour} className="grid grid-cols-[52px_1fr] min-h-[68px]">
                  <div className="text-xs text-ink-400 -mt-2">{faDigits(`${pad(hour)}:00`)}</div>
                  <div className="border-t border-cream-100" />
                </div>
              ))}
              <div className="absolute inset-0 left-[52px] pointer-events-none" dir="rtl">
                {dayItems(dateKey(selected)).map((a) => {
                  const [h, m] = a.start_time.split(':').map(Number);
                  const top = ((h - 8) * 60 + m) / 60 * 68;
                  const end = new Date(`2000-01-01T${a.start_time}:00`);
                  end.setMinutes(end.getMinutes() + a.duration);
                  return (
                    <div key={a.id} className="pointer-events-auto absolute left-2 right-1 rounded-xl border-r-4 border-rose-400 bg-rose-50 p-3 shadow-sm" style={{ top: `${top}px`, minHeight: `${Math.max(62, a.duration / 60 * 68)}px` }}>
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold text-rose-600">
                            {faDigits(a.start_time)} – {faDigits(`${pad(end.getHours())}:${pad(end.getMinutes())}`)} <span className="text-ink-400">· {faNumber(a.duration)} {t('appointments.minuteUnit')}</span>
                          </p>
                          <p className="font-semibold text-ink-800 mt-1">{a.customer_name} <span className="font-normal text-ink-500">— {a.service}</span></p>
                          <p className="text-xs text-ink-500 flex items-center gap-1 mt-1"><Phone size={12} />{faDigits(a.customer_phone)}{a.notes ? ` · ${a.notes}` : ''}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`rounded-full px-2 py-1 text-[11px] ${statuses[a.status]?.cls || 'bg-slate-100 text-slate-600'}`}>{statuses[a.status]?.label || a.status}</span>
                          {['booked', 'confirmed'].includes(a.status) && (
                            <button title={t('appointments.markCompleted')} aria-label={t('appointments.markCompleted')} onClick={() => changeStatus(a.id, 'completed')} className="p-1.5 bg-white border rounded-lg text-emerald-600"><Check size={15} /></button>
                          )}
                          <button title={t('appointments.cancel')} aria-label={t('appointments.cancel')} onClick={() => changeStatus(a.id, 'cancelled')} className="p-1.5 bg-white border rounded-lg text-ink-400"><X size={15} /></button>
                          <button title={t('appointments.delete')} aria-label={t('appointments.delete')} onClick={async () => {
                            if (confirm(t('appointments.deleteConfirm'))) {
                              await api.del(`/appointments/${a.id}`);
                              load();
                            }
                          }} className="p-1.5 bg-white border rounded-lg text-rose-400"><Trash2 size={15} /></button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              {dayItems(dateKey(selected)).length === 0 && <div className="absolute right-2 top-8 text-sm text-ink-300" dir="rtl">{t('appointments.dayClear')}</div>}
            </div>
          )}
        </div>
      </section>

      {open && (
        <div className="fixed inset-0 z-50 bg-ink-900/40 backdrop-blur-sm flex items-center justify-center p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <form onSubmit={create} className="w-full max-w-lg rounded-2xl bg-white shadow-xl p-6 space-y-4">
            <div className="flex justify-between items-start">
              <div><p className="text-sm text-rose-500 font-medium">{t('appointments.newBooking')}</p><h2 className="text-xl font-semibold text-ink-800 mt-1">{t('appointments.schedule')}</h2></div>
              <button type="button" onClick={() => setOpen(false)} aria-label={t('common.close')} className="p-2 text-ink-400"><X size={20} /></button>
            </div>
            {error && <p className="text-sm text-rose-600 bg-rose-50 rounded-lg p-3">{error}</p>}
            <label className="block text-sm text-ink-600">{t('appointments.customer')}
              <select name="customer_id" required className="mt-1 w-full rounded-xl border border-cream-200 p-3 bg-white">
                <option value="">{t('appointments.chooseCustomer')}</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.full_name} · {faDigits(c.phone)}</option>)}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm text-ink-600">{t('appointments.date')}<input name="date" type="date" required defaultValue={dateKey(selected)} className="mt-1 w-full rounded-xl border border-cream-200 p-3" /></label>
              <label className="block text-sm text-ink-600">{t('appointments.startTime')}<input name="start_time" type="time" required defaultValue="09:00" className="mt-1 w-full rounded-xl border border-cream-200 p-3" /></label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm text-ink-600">{t('appointments.service')}<input name="service" required placeholder={t('appointments.servicePlaceholder')} className="mt-1 w-full rounded-xl border border-cream-200 p-3" /></label>
              <label className="block text-sm text-ink-600">{t('appointments.duration')}
                <select name="duration" className="mt-1 w-full rounded-xl border border-cream-200 p-3 bg-white">
                  <option value="30">{t('appointments.minutes', { n: faNumber(30) })}</option>
                  <option value="45">{t('appointments.minutes', { n: faNumber(45) })}</option>
                  <option value="60">{t('appointments.oneHour')}</option>
                  <option value="90">{t('appointments.oneAndHalfHours')}</option>
                  <option value="120">{t('appointments.twoHours')}</option>
                </select>
              </label>
            </div>
            <label className="block text-sm text-ink-600">{t('appointments.notes')}<textarea name="notes" rows={2} placeholder={t('appointments.notesPlaceholder')} className="mt-1 w-full rounded-xl border border-cream-200 p-3" /></label>
            <button disabled={busy} className="w-full rounded-xl bg-rose-500 text-white font-medium py-3 disabled:opacity-50">
              {busy ? t('appointments.saving') : t('appointments.confirmBooking')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
