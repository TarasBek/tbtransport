/* 💶 Expenses: VAT back, net amounts and vignette validity – plain logic, tested in tests/unit/expenses.test.mjs. */

export interface Expense { amount: number; vat?: number }

/** net amount of a gross one */
export const netOf = (x: Expense): number => x.amount / (1 + (x.vat || 0) / 100);

/** «I reclaim VAT» (Vorsteuerabzug): yes by default, except 0 %, meals and accommodation */
export const vrDef = (cat: string, vat: string | number): boolean => (+String(vat).replace(',', '.') || 0) > 0 && cat !== 'Spesen/Essen' && cat !== 'Unterkunft';

/** vignette types per country: [code, name, how, count]; d = days in a row, m = to the same day N months later, cal = to 31.01 of the following year */
export type VigType = [string, string, 'd' | 'm' | 'cal', number?];
export const VIGC: Record<string, [string, VigType[]]> = {
  AT: ['Австрія', [['d1', '1 день', 'd', 1], ['d10', '10 днів', 'd', 10], ['m2', '2 місяці', 'm', 2], ['y', 'Рік (до 31.01)', 'cal']]],
  CZ: ['Чехія', [['d1', '1 день', 'd', 1], ['d10', '10 днів', 'd', 10], ['d30', '30 днів', 'd', 30], ['y', 'Рік (365 днів)', 'd', 365]]],
  SK: ['Словаччина', [['d1', '1 день', 'd', 1], ['d10', '10 днів', 'd', 10], ['d30', '30 днів', 'd', 30], ['y', 'Рік (365 днів)', 'd', 365]]],
  HU: ['Угорщина', [['d1', '1 день', 'd', 1], ['d10', '10 днів', 'd', 10], ['m1', 'Місяць', 'm', 1], ['y', 'Рік (до 31.01)', 'cal']]],
  SI: ['Словенія', [['d7', '7 днів', 'd', 7], ['m1', 'Місяць', 'm', 1], ['m6', '6 місяців', 'm', 6], ['y', 'Рік (12 місяців)', 'm', 12]]],
  CH: ['Швейцарія', [['y', 'Рік (до 31.01)', 'cal']]],
  BG: ['Болгарія', [['d7', '7 днів', 'd', 7], ['d30', '30 днів', 'd', 30], ['m3', '3 місяці', 'm', 3], ['y', 'Рік (365 днів)', 'd', 365]]],
  RO: ['Румунія', [['d1', '1 день', 'd', 1], ['d7', '7 днів', 'd', 7], ['d30', '30 днів', 'd', 30], ['d90', '90 днів', 'd', 90], ['y', '12 місяців', 'm', 12]]],
  MD: ['Молдова', [['d7', '7 днів', 'd', 7], ['d15', '15 днів', 'd', 15], ['d30', '30 днів', 'd', 30], ['d90', '90 днів', 'd', 90], ['y', 'Рік (365 днів)', 'd', 365]]],
};
export const VIGK = ['AT', 'CZ', 'SK', 'HU', 'SI', 'CH', 'BG', 'RO', 'MD'];

const pad = (n: number) => String(n).padStart(2, '0');
const isoD = (d: Date) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

/** last day a vignette bought in country c, type t, from date `from` (yyyy-mm-dd) is valid; '' when unknown */
export function vigEnd(c: string, t: string, from: string): string {
  const C = VIGC[c]; if (!C || !from || !/^\d{4}-\d{2}-\d{2}$/.test(from)) return '';
  const T = C[1].find((x) => x[0] === t); if (!T) return '';
  const p = from.split('-').map(Number), d = new Date(p[0], p[1] - 1, p[2], 12);
  if (T[2] === 'd') { d.setDate(d.getDate() + (T[3] || 1) - 1); return isoD(d); }
  if (T[2] === 'm') { const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + (T[3] || 1)); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return isoD(d); }
  /* yearly calendar vignette: one bought in December is already next year's */
  const vy = p[1] === 12 ? p[0] + 1 : p[0]; return (vy + 1) + '-01-31';
}
