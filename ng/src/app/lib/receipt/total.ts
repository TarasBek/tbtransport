/* The sum to pay. Every amount on the receipt is a candidate and collects points: a word like «Summe» next to it,
   the card payment repeating it, litres × price or net + VAT giving exactly it. The best one wins. */
import { money, words } from './text';

const STRONG = words(
  'summe|gesamt(?:betrag|summe|preis)?|zu (?:be)?zahlen(?:der betrag)?|zahlbetrag|endbetrag|rechnungsbetrag|brutto(?:betrag)?|suma|razem|do zap[łl]aty|celkem|k [úu]hrad[ěe]|spolu|total a pagar|a pagar|totale(?: complessivo)?|da pagare|net [àa] payer|ttc|total|v[ée]gösszeg|[öo]sszesen|fizetend[őo]|skupaj|za pla[čc]ilo|ukupno|amount due|te betalen|totaal',
);
const WEAK = words('betrag|importe|importo|montant|amount|valor|kwota|[čc][áa]stka');
const NOT_TOTAL = words(
  'netto|net|zwischensumme|subtotal|sous-total|ust|mwst|mwst-betrag|vat|ptu|dph|iva|tva|btw|ddv|pdv|steuer(?:betrag)?|podatek|r[üu]ckgeld|wechselgeld|gegeben|erhalten|change|troco|cambio|resto|reszta|vr[áa]tit|rabatt|discount|rabat|sleva|desconto|descuento|sconto|gespart|ersparnis|punkte|bonus|pfand|imponibile|base|anzahl|artikel',
);
/** «Summe inkl. MwSt», «Total IVA incluido», «TVA comprise» are totals although they name the tax */
const INCL = /\b(?:inkl|incl|einschl|inclu|compris)|\bttc\b|\bi\.i\./iu;
const PAID = words(
  'karte|kartenzahlung|visa|master(?:card)?|maestro|bankomat|girocard|debit|contactless|kontaktlos|karta|tarjeta|cart[ãa]o|carte|multibanco|eur|€',
);
/** a row with no words of its own: the amount printed under or beside its label */
const BARE = /^[^\p{L}]*(?:(?:eur|euro|pln|z[łl]|k[čc]|czk|chf|huf|ft)[^\p{L}]*)?$/iu;
/** VAT rates in the EU, Switzerland and the UK */
export const VAT_KNOWN = [
  5, 5.5, 6, 7, 7.7, 8, 8.1, 9, 9.5, 10, 12, 13, 13.5, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24,
  25, 25.5, 27,
];
const MAX = 20000;
const POINTS = { strong: 6, weak: 3, bad: -2, paid: 1, again: 1, fuel: 5, tax: 4, biggest: 1 };

/** whole amounts, printed only in crowns and forints: «Celkem 1 250 Kč» */
const WHOLE = /(?<![\d.,])(\d{1,3}(?:[ .]\d{3})+|\d{2,6})\s*(?:k[čc]|czk|huf|ft)(?!\p{L})/giu;
const amountsOf = (row: string): number[] => {
  const m = money(row);
  if (m.length) return m;
  return [...row.matchAll(WHOLE)].map((w) => parseInt(w[1].replace(/\D/g, ''), 10));
};

const kindOf = (row: string): 'strong' | 'weak' | 'bad' | null => {
  if (NOT_TOTAL.test(row) && !(INCL.test(row) && !/zwischen|sub|sous/i.test(row))) return 'bad';
  if (STRONG.test(row)) return 'strong';
  return WEAK.test(row) ? 'weak' : null;
};

/** the rate when `gross` = net + tax with a real VAT rate, from amounts printed on the receipt */
export function taxRate(gross: number, all: number[]): number | null {
  for (const net of all) {
    const tax = gross - net;
    if (net <= tax || tax < 0.05 || !all.some((v) => Math.abs(v - tax) < 0.011)) continue;
    const slack = 0.02 + 1.2 / net; /* the tax is rounded to a cent */
    const rate = VAT_KNOWN.find((r) => Math.abs((tax / net) * 100 - r) <= slack);
    if (rate) return rate;
  }
  return null;
}

/** litres × price per litre (three decimals, «1,659») that give exactly `gross` */
export function fuelPair(gross: number, all: string): { liters: number; price: number } | null {
  const nums = [...all.matchAll(/(?<![\d.,])(\d{1,3})[.,](\d{2,3})(?![\d%])(?![.,]\d)/g)];
  const value = (m: RegExpMatchArray): number => parseFloat(m[1] + '.' + m[2]);
  const prices = nums.filter((m) => m[2].length === 3).map(value);
  for (const price of prices.filter((p) => p > 0.4 && p < 60)) {
    for (const liters of nums.map(value)) {
      if (liters >= 3 && liters !== price && Math.abs(liters * price - gross) <= 0.02)
        return { liters, price };
    }
  }
  return null;
}

/* the label's own row, else the bare amount just below or above it (a tilted photo tears them apart) */
function labelled(rows: string[], i: number): number[] {
  const own = amountsOf(rows[i]);
  if (own.length) return own;
  for (const j of [i + 1, i - 1]) {
    const near = rows[j] !== undefined && BARE.test(rows[j]) ? amountsOf(rows[j]) : [];
    if (near.length) return near;
  }
  return [];
}

export function findTotal(rows: string[], all: string): number | undefined {
  const score = new Map<number, number>();
  const add = (v: number, p: number): unknown => score.set(v, (score.get(v) ?? 0) + p);
  const everything = rows.flatMap(amountsOf).filter((v) => v > 0 && v < MAX);
  new Set(everything).forEach((v) => add(v, 0));
  let seen = false; /* the first total counts more: cash given and change come below it */
  rows.forEach((row, i) => {
    const kind = kindOf(row);
    const m = (kind && kind !== 'bad' ? labelled(rows, i) : amountsOf(row)).filter((v) =>
      score.has(v),
    );
    if (!m.length) return;
    if (kind === 'bad') m.forEach((v) => add(v, POINTS.bad));
    else if (kind) {
      add(Math.max(...m), POINTS[kind] + (kind === 'strong' && !seen ? 1 : 0));
      seen ||= kind === 'strong';
    } else if (PAID.test(row)) new Set(m).forEach((v) => add(v, POINTS.paid));
  });
  for (const v of score.keys()) {
    if (everything.filter((x) => x === v).length > 1) add(v, POINTS.again);
    if (fuelPair(v, all)) add(v, POINTS.fuel);
    if (taxRate(v, everything)) add(v, POINTS.tax);
  }
  if (!score.size) return undefined;
  add(Math.max(...score.keys()), POINTS.biggest);
  return [...score].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
}

/** every amount on the receipt */
export const allAmounts = (rows: string[]): number[] => rows.flatMap(amountsOf);
