/* 📷 A scanned receipt into the form: sum, date, litres, VAT, place and payment; odd things go into the note. */
import { vrDef } from '../../lib/expenses';
import { type Receipt } from '../../lib/receipt';
import { type FilesOf } from '../../core/doc-files';
import { NS, VAT_RATES, catVat, CATEGORIES, type Draft } from './expense.model';

export interface Scanned {
  draft: Draft;
  foreign: string | null;
}

/** the form after a receipt was read; `foreign` is the currency when it is not euro (the user converts it) */
export function applyReceipt(d: Draft, r: Receipt, vatBackOff: boolean): Scanned {
  let next: Draft = { ...d };
  if (r.cat && r.cat !== d.cat && CATEGORIES.some((c) => c[0] === r.cat)) {
    const vat = String(catVat(r.cat));
    next = { ...next, cat: r.cat, vat, vr: !vatBackOff && vrDef(r.cat, vat) };
  }
  for (const k of ['date', 'amount', 'liters', 'vendor', 'pay'] as const)
    if (r[k]) next = { ...next, [k]: r[k] };
  if (r.vendor) next.vendorG = null;
  const odd: string[] = [];
  if (r.vat != null) {
    const v = Number(String(r.vat).replace(',', '.'));
    if (Number.isInteger(v) && (VAT_RATES as readonly string[]).includes(String(v)))
      next = { ...next, vat: String(v), vr: !vatBackOff && vrDef(next.cat, String(v)) };
    else odd.push('USt ' + r.vat + ' %');
  }
  if (r.cur) odd.push(r.amount + ' ' + r.cur);
  if (odd.length) next.note = [next.note, ...odd].filter(Boolean).join(' · ');
  return { draft: next, foreign: r.cur ?? null };
}

/** names on Google Drive are English whatever the app's language (same as the old app) */
const CAT_EN: Record<string, string> = {
  Diesel: 'Diesel',
  'Maut/Vignette': 'Toll',
  Unterkunft: 'Accommodation',
  Parken: 'Parking',
  'Service/Reparatur': 'Service',
  Reifen: 'Tyres',
  Versicherung: 'Insurance',
  'Telefon/Internet': 'Phone',
  'Software/Börse': 'Software',
  Buchhaltung: 'Accounting',
  'Spesen/Essen': 'Meals',
  Waschen: 'Car wash',
  Sonstiges: 'Other',
};
const MAX_NAME = 80;
/** «2026-12-20» */
const DAY_LEN = 10;

/** «2026-12-20 Diesel OMV 84.50 EUR 1.jpg» */
export function receiptFileName(
  x: { date: string; cat: string; vendor: string; amount: number },
  n: number,
  pdf: boolean,
): string {
  const title = [CAT_EN[x.cat] ?? 'Other', x.vendor, x.amount.toFixed(2) + ' EUR']
    .filter(Boolean)
    .join(' ');
  const clean = title
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME);
  return [x.date.slice(0, DAY_LEN), clean, n].filter(Boolean).join(' ') + (pdf ? '.pdf' : '.jpg');
}

/** where the receipts of an expense live (Drive folder «Receipts», list «files» in the record) */
export const receiptsOf = (x: {
  id: string;
  date: string;
  cat: string;
  vendor: string;
  amount: number;
}): FilesOf => ({
  ns: NS,
  id: x.id,
  key: 'files',
  kind: 'beleg',
  name: (n, pdf) => receiptFileName(x, n, pdf),
});
