/* 🛣 Vignette part of the form: choosing country and type fills «valid to» by itself, until the user changes it. */
import { VIG, vigEnd } from '../../lib/expenses';
import { type Draft } from './expense.model';

type Vig = Pick<Draft, 'date' | 'vigC' | 'vigT' | 'vigFrom' | 'vigTo' | 'vigManual'>;

const recalc = (d: Vig): Vig =>
  d.vigManual ? d : { ...d, vigTo: vigEnd(d.vigC, d.vigT, d.vigFrom) };

/** a country (or '' = not a vignette); keeps the type when the country has it, otherwise the longest one */
export function pickCountry(d: Vig, cc: string): Vig {
  if (!cc) return { ...d, vigC: '', vigT: '', vigFrom: '', vigTo: '', vigManual: false };
  const types = VIG[cc] ?? [];
  const vigT = types.some((t) => t[0] === d.vigT) ? d.vigT : (types[types.length - 1]?.[0] ?? '');
  return recalc({ ...d, vigC: cc, vigT, vigFrom: d.vigFrom || d.date, vigManual: false });
}

export const pickType = (d: Vig, t: string): Vig => recalc({ ...d, vigT: t, vigManual: false });

export const setFrom = (d: Vig, from: string): Vig => recalc({ ...d, vigFrom: from });

/** «valid to» typed by hand counts as manual unless it is what the type gives anyway; emptied: counted again */
export function setTo(d: Vig, to: string): Vig {
  if (!to) return recalc({ ...d, vigManual: false });
  return { ...d, vigTo: to, vigManual: to !== vigEnd(d.vigC, d.vigT, d.vigFrom) };
}
