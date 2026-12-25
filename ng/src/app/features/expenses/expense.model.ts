/* 💶 One expense as it is stored (Supabase `docs`, ns «ausgaben»), and the form that edits it.
   Category and payment codes are German and stored as they are; their names are translations (cat.*, pay.*). */
import { type DriveFile } from '../../core/drive';
import { vigEnd, vrDef } from '../../lib/expenses';
import { parseNum } from '../../lib/money';
import { todayIso } from '../../lib/dates';

export const NS = 'ausgaben';
/** the page's settings record in the same list – not an expense */
export const SETTINGS_ID = 'settings';

/** [code, icon, usual VAT %] */
export const CATEGORIES = [
  ['Diesel', '⛽', 20],
  ['Maut/Vignette', '🛣️', 20],
  ['Unterkunft', '🛏️', 10],
  ['Parken', '🅿️', 20],
  ['Service/Reparatur', '🔧', 20],
  ['Reifen', '🛞', 20],
  ['Versicherung', '🛡️', 0],
  ['Telefon/Internet', '📱', 20],
  ['Software/Börse', '💻', 20],
  ['Buchhaltung', '📒', 20],
  ['Spesen/Essen', '🍽️', 10],
  ['Waschen', '🧽', 20],
  ['Sonstiges', '📦', 20],
] as const;
export const PAYMENTS = ['Karte', 'Bar', 'UTA', 'Überweisung'] as const;
export const VAT_RATES = ['20', '19', '13', '10', '7', '0'] as const;
export const FUEL = 'Diesel';
export const VIGNETTE_CAT = 'Maut/Vignette';
const OTHER = 'Sonstiges';
const DEFAULT_VAT = 20;

export const catIcon = (cat: string): string => CATEGORIES.find((c) => c[0] === cat)?.[1] ?? '📦';
export const catVat = (cat: string): number =>
  CATEGORIES.find((c) => c[0] === cat)?.[2] ?? DEFAULT_VAT;

export interface Expense {
  id: string;
  date: string;
  cat: string;
  vendor: string;
  vendorG: [number, number] | null;
  amount: number;
  vat: number;
  liters: number;
  pay: string;
  odo: number;
  note: string;
  vr: boolean;
  vigC: string;
  vigT: string;
  vigFrom: string;
  vigTo: string;
  created: string;
  files: DriveFile[];
}

type Raw = Partial<Record<keyof Expense, unknown>>;

/** a stored record → an expense with every field filled (old records miss some) */
export function toExpense(id: string, data: unknown): Expense {
  const x = (data ?? {}) as Raw;
  const vat = x.vat == null ? DEFAULT_VAT : Number(x.vat);
  const cat = String(x.cat || OTHER);
  return {
    id,
    cat,
    vat,
    date: String(x.date ?? ''),
    vendor: String(x.vendor ?? ''),
    vendorG: Array.isArray(x.vendorG) ? (x.vendorG as [number, number]) : null,
    amount: Number(x.amount) || 0,
    liters: Number(x.liters) || 0,
    pay: String(x.pay ?? ''),
    odo: Number(x.odo) || 0,
    note: String(x.note ?? ''),
    vr: x.vr == null ? vrDef(cat, vat) : Boolean(x.vr),
    vigC: String(x.vigC ?? ''),
    vigT: String(x.vigT ?? ''),
    vigFrom: String(x.vigFrom ?? ''),
    vigTo: String(x.vigTo ?? ''),
    created: String(x.created ?? ''),
    files: Array.isArray(x.files) ? (x.files as DriveFile[]) : [],
  };
}

/** newest first; same day: the later added first */
export const byNewest = (a: Expense, b: Expense): number =>
  b.date.localeCompare(a.date) || b.created.localeCompare(a.created);

/** what the form holds: texts as typed («84,50»), plus whether the user changed «VAT back» or the vignette end himself */
export interface Draft {
  date: string;
  cat: string;
  vendor: string;
  vendorG: [number, number] | null;
  amount: string;
  vat: string;
  liters: string;
  pay: string;
  odo: string;
  note: string;
  vr: boolean;
  vrManual: boolean;
  vigC: string;
  vigT: string;
  vigFrom: string;
  vigTo: string;
  vigManual: boolean;
}

/** an empty form; `vatBackOff`: the user switched «VAT back» off last time, so it stays off */
export function blankDraft(cat: string = FUEL, vatBackOff = false): Draft {
  const vat = String(catVat(cat));
  return {
    date: todayIso(),
    cat,
    vendor: '',
    vendorG: null,
    amount: '',
    vat,
    liters: '',
    pay: PAYMENTS[0],
    odo: '',
    note: '',
    vr: !vatBackOff && vrDef(cat, vat),
    vrManual: false,
    vigC: '',
    vigT: '',
    vigFrom: '',
    vigTo: '',
    vigManual: false,
  };
}

/** a stored expense → the form for editing it */
export function draftOf(x: Expense): Draft {
  const txt = (n: number): string => (n ? String(n).replace('.', ',') : '');
  return {
    date: x.date,
    cat: x.cat,
    vendor: x.vendor,
    vendorG: x.vendorG,
    amount: String(x.amount).replace('.', ','),
    vat: String(x.vat),
    liters: txt(x.liters),
    pay: x.pay,
    odo: x.odo ? String(x.odo) : '',
    note: x.note,
    vr: x.vr,
    vrManual: true,
    vigC: x.vigC,
    vigT: x.vigT,
    vigFrom: x.vigFrom,
    vigTo: x.vigTo,
    vigManual: !!x.vigTo && x.vigTo !== vigEnd(x.vigC, x.vigT, x.vigFrom),
  };
}

/** what is wrong with the form (a translation key), or null */
export function problem(d: Draft): string | null {
  if (!d.date) return 'expenses.msg.date';
  if (parseNum(d.amount) === null) return 'expenses.msg.amount';
  if (d.vigC && !d.vigTo) return 'expenses.msg.vignetteTo';
  return null;
}

/** the form → the record to store (same fields as the old app writes) */
export function recordOf(d: Draft): Record<string, unknown> {
  const vat = parseNum(d.vat) ?? 0;
  const vig = d.cat === VIGNETTE_CAT && d.vigC;
  return {
    date: d.date,
    cat: d.cat,
    vendor: d.vendor,
    vendorG: d.vendorG,
    amount: parseNum(d.amount),
    vat,
    liters: d.cat === FUEL ? (parseNum(d.liters) ?? 0) : 0,
    pay: d.pay,
    odo: parseNum(d.odo) ?? 0,
    note: d.note,
    vr: vat > 0 && d.vr,
    vigC: vig ? d.vigC : '',
    vigT: vig ? d.vigT : '',
    vigFrom: vig ? d.vigFrom : '',
    vigTo: vig ? d.vigTo : '',
  };
}
