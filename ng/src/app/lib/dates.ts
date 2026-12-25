/* 📅 Dates as text «yyyy-mm-dd» (how they are stored). Plain functions (no Angular). */

const pad = (n: number): string => String(n).padStart(2, '0');

/** a Date → «2026-12-25» (local day) */
export const isoDate = (d: Date): string =>
  d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

/** today as «2026-12-25» */
export const todayIso = (): string => isoDate(new Date());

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
