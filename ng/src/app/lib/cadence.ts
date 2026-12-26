/* 🚚 Cadences: work periods from leaving home to coming back, like on the tachograph (not calendar months). One may
   be open (no end yet); two never share a day, so no trip or expense counts twice. Plain functions (no Angular). */
import { dmy, fromIso } from './dates';

const DAY_MS = 864e5;
const NO_END = '9999-12-31';
const DAY_MONTH = 6; // length of «25.12.»

export interface Cadence {
  id: string;
  /** first day, «2026-12-01» */
  from: string;
  /** last day; '' while it is still going on */
  to: string;
}
export interface Days {
  from: string;
  to: string;
}

const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v);

/** saved rows → cadences, newest first; rows without a first day are skipped */
export function toCadences(rows: readonly { id: string; data: unknown }[]): Cadence[] {
  return rows
    .map(({ id, data }) => {
      const d = (data ?? {}) as Partial<Days>;
      return { id, from: isDay(d.from) ? d.from : '', to: isDay(d.to) ? d.to : '' };
    })
    .filter((c) => c.from)
    .sort((a, b) => b.from.localeCompare(a.from));
}

/** how many days, both ends counted */
export const daysBetween = (a: string, b: string): number =>
  Math.round((fromIso(b).getTime() - fromIso(a).getTime()) / DAY_MS) + 1;

/** what is wrong with the dates (a translation key), or '' */
export function cadenceProblem(d: Days, others: readonly Cadence[], today: string): string {
  if (!isDay(d.from)) return 'cad.err.from';
  if (d.from > today || d.to > today) return 'cad.err.future';
  if (d.to && d.to < d.from) return 'cad.err.order';
  const end = d.to || NO_END;
  return others.some((o) => d.from <= (o.to || NO_END) && o.from <= end) ? 'cad.err.overlap' : '';
}

/** «05.11. – 28.11.2026»; `now` is the word for «still going on» */
export function cadenceLabel(c: Days, now: string): string {
  if (!c.to) return dmy(c.from) + ' – ' + now;
  const sameYear = c.from.slice(0, 4) === c.to.slice(0, 4);
  return (sameYear ? dmy(c.from).slice(0, DAY_MONTH) : dmy(c.from)) + ' – ' + dmy(c.to);
}
