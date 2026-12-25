/* 💶 Expenses: VAT back, net amounts and vignette validity – plain logic, tested in ng/src/app/lib/expenses.spec.ts. */

export interface Expense {
  amount: number;
  vat?: number;
}

/** net amount of a gross one */
export const netOf = (x: Expense): number => x.amount / (1 + (x.vat || 0) / 100);

/** «I reclaim VAT» (Vorsteuerabzug): yes by default, except 0 %, meals and accommodation */
export const vrDef = (cat: string, vat: string | number): boolean =>
  (+String(vat).replace(',', '.') || 0) > 0 && cat !== 'Spesen/Essen' && cat !== 'Unterkunft';

/** vignette types per country: [code, how, count]; d = days in a row, m = to the same day N months later, cal = to 31.01 of the following year.
    The codes are stored with each expense, so they never change. Names are translations: `vignette.country.<CC>`
    and `vignette.len.<vigLen()>`. */
export type VigType = [string, 'd' | 'm' | 'cal', number?];
export const VIG: Record<string, VigType[]> = {
  AT: [
    ['d1', 'd', 1],
    ['d10', 'd', 10],
    ['m2', 'm', 2],
    ['y', 'cal'],
  ],
  CZ: [
    ['d1', 'd', 1],
    ['d10', 'd', 10],
    ['d30', 'd', 30],
    ['y', 'd', 365],
  ],
  SK: [
    ['d1', 'd', 1],
    ['d10', 'd', 10],
    ['d30', 'd', 30],
    ['y', 'd', 365],
  ],
  HU: [
    ['d1', 'd', 1],
    ['d10', 'd', 10],
    ['m1', 'm', 1],
    ['y', 'cal'],
  ],
  SI: [
    ['d7', 'd', 7],
    ['m1', 'm', 1],
    ['m6', 'm', 6],
    ['y', 'm', 12],
  ],
  CH: [['y', 'cal']],
  BG: [
    ['d7', 'd', 7],
    ['d30', 'd', 30],
    ['m3', 'm', 3],
    ['y', 'd', 365],
  ],
  RO: [
    ['d1', 'd', 1],
    ['d7', 'd', 7],
    ['d30', 'd', 30],
    ['d90', 'd', 90],
    ['y', 'm', 12],
  ],
  MD: [
    ['d7', 'd', 7],
    ['d15', 'd', 15],
    ['d30', 'd', 30],
    ['d90', 'd', 90],
    ['y', 'd', 365],
  ],
};
/** translation key of a vignette's length: d10, m2, cal … */
export const vigLen = (t: VigType): string => (t[1] === 'cal' ? 'cal' : t[1] + (t[2] ?? 1));
export const VIGK = ['AT', 'CZ', 'SK', 'HU', 'SI', 'CH', 'BG', 'RO', 'MD'];

const pad = (n: number) => String(n).padStart(2, '0');
const isoD = (d: Date) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

/** last day a vignette bought in country c, type t, from date `from` (yyyy-mm-dd) is valid; '' when unknown */
export function vigEnd(c: string, t: string, from: string): string {
  const C = VIG[c];
  if (!C || !from || !/^\d{4}-\d{2}-\d{2}$/.test(from)) return '';
  const T = C.find((x) => x[0] === t);
  if (!T) return '';
  const p = from.split('-').map(Number),
    d = new Date(p[0], p[1] - 1, p[2], 12);
  if (T[1] === 'd') {
    d.setDate(d.getDate() + (T[2] || 1) - 1);
    return isoD(d);
  }
  if (T[1] === 'm') {
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + (T[2] || 1));
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, last));
    return isoD(d);
  }
  /* yearly calendar vignette: one bought in December is already next year's */
  const vy = p[1] === 12 ? p[0] + 1 : p[0];
  return vy + 1 + '-01-31';
}
