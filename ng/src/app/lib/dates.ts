/* 📅 Dates as text «yyyy-mm-dd» (how they are stored). Plain functions (no Angular). */

const pad = (n: number): string => String(n).padStart(2, '0');

/** a Date → «2026-12-25» (local day) */
export const isoDate = (d: Date): string =>
  d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

/** today as «2026-12-25» */
export const todayIso = (): string => isoDate(new Date());

/** «2026-12-25T10:00…» → «2026-12-25» */
export const dayOf = (iso: string): string => iso.slice(0, 10);

/** «2026-12-25» → «2026-12» */
export const monthOf = (iso: string): string => iso.slice(0, 7);

/** «2026-12-25» → a Date at noon (no time-zone surprises) */
export const fromIso = (iso: string): Date =>
  new Date(iso.length === 7 ? iso + '-15T12:00:00' : iso + 'T12:00:00');

/** «2026-12-25» → «25.12.2026» */
export const dmy = (iso: string): string => iso.split('-').reverse().join('.');

/** months that have records, newest first («2026-12») */
export const monthsOf = (rows: readonly { date: string }[]): string[] =>
  [...new Set(rows.map((x) => monthOf(x.date)))].sort().reverse();

/** «Mo, 05.01., 14:30» – a departure or an arrival */
export const dayTime = (d: Date, locale: string): string =>
  new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);

const MIN_S = 60;
const HOUR_S = 3600;
const DAY_S = 86_400;
const MS = 1000;

/** «5 minutes ago», «yesterday» … */
export function timeAgo(iso: string, now: number, locale: string): string {
  const t = new Date(iso).getTime();
  if (isNaN(t)) return '';
  const s = (t - now) / MS,
    a = Math.abs(s),
    rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  if (a < MIN_S) return rtf.format(0, 'minute');
  if (a < HOUR_S) return rtf.format(Math.round(s / MIN_S), 'minute');
  if (a < DAY_S) return rtf.format(Math.round(s / HOUR_S), 'hour');
  return rtf.format(Math.round(s / DAY_S), 'day');
}
