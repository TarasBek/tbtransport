/* Date, litres, VAT rate, currency and payment of a receipt. Unsure means undefined. */
import { fuelPair, taxRate, VAT_KNOWN } from './total';
import { comma, money, words } from './text';

const iso = (y: string, m: number, d: number): string => {
  const year = +y < 100 ? 2000 + +y : +y;
  if (m < 1 || m > 12 || d < 1 || d > 31 || year < 2015 || year > 2100) return '';
  return year + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
};

/* month names by their first letters: German, English, Spanish, Portuguese, Italian, French */
const MONTHS = [
  /^(jan|jän|ene|gen)/i,
  /^(feb|fev|fév)/i,
  /^(mar|mär|mrz)/i,
  /^(apr|abr|avr)/i,
  /^(mai|may|mag)/i,
  /^(jun|giu|juin)/i,
  /^(jul|lug|juil)/i,
  /^(aug|ago|aoû|aou)/i,
  /^(sep|set)/i,
  /^(oct|okt|out|ott)/i,
  /^nov/i,
  /^(dec|dez|dic|déc)/i,
];
const DMY =
  /(?<!\d)(?<!\d[.,/-])(\d{1,2})(?:\. |[.,/-])(\d{1,2})(?:\. |[.,/-])(20\d{2}|\d{2})(?!\d)/g;
const YMD = /(?<!\d)(20\d{2})[./-](\d{1,2})[./-](\d{1,2})(?!\d)/g;
const NAMED = /(?<!\d)(\d{1,2})[. /-]{1,2}(\p{L}{3,9})[. /-]{1,2}(20\d{2}|\d{2})(?!\d)/gu;
const TIME = /(?<!\d)[0-2]?\d:[0-5]\d(?!\d)/;
const DATE_WORD = words('datum|date|data|fecha|d[áa]tum|dne');

/** the day of the purchase: not in the future; a date with a time or a word «Datum» beside it wins, then the newest */
export function findDate(rows: string[], today?: string): string | undefined {
  const found: { day: string; sure: number }[] = [];
  for (const row of rows) {
    const days = [
      ...[...row.matchAll(YMD)].map((m) => iso(m[1], +m[2], +m[3])),
      ...[...row.matchAll(DMY)].map((m) => iso(m[3], +m[2], +m[1])),
      ...[...row.matchAll(NAMED)].map((m) =>
        iso(m[3], MONTHS.findIndex((x) => x.test(m[2])) + 1, +m[1]),
      ),
    ];
    const sure = Number(TIME.test(row)) + Number(DATE_WORD.test(row));
    days.filter((d) => d && (!today || d <= today)).forEach((day) => found.push({ day, sure }));
  }
  return found.sort((a, b) => b.sure - a.sure || b.day.localeCompare(a.day))[0]?.day;
}

/* «52,31 l», «52.31 L», «52,31 Ltr»; the camera also reads the «l» as «I» or «|» */
const LITERS =
  /(?<![\d.,])(\d{1,3}[.,]\d{2,3})\s*(?:(?:l|lt|ltr|lit|liter|litr[eoyiůu]?s?)(?![\p{L}\d/])|[I|](?![\p{L}\d]))/giu;
const LITERS_BEFORE =
  /(?:liter|litros?|litri|litres?|ltr|menge|volumen?|volume|quantit[àéa]|quantidade|cantidad|ilo[śs][ćc]|mno[žz]stv[íi])[^\d\n]{0,14}(\d{1,3}[.,]\d{2,3})(?!\d)/giu;

export function findLiters(all: string, total?: number): string | undefined {
  const pair = total ? fuelPair(total, all) : null;
  if (pair) return comma(pair.liters);
  const value = (m: RegExpMatchArray): number => parseFloat(m[1].replace(',', '.'));
  /* three decimals below 3 is the price of a litre, not litres */
  const ok = (m: RegExpMatchArray): boolean =>
    value(m) > 1 && value(m) < 600 && !(value(m) < 3 && /[.,]\d{3}$/.test(m[1]));
  const m = [...all.matchAll(LITERS), ...all.matchAll(LITERS_BEFORE)].find(ok);
  return m ? comma(value(m)) : undefined;
}

const TAX = /ust|mwst|m\.w\.st|vat|ptu|dph|iva|tva|btw|ddv|pdv|steuer|tax/i;
const NOT_TAX = /rabatt|skonto|discount|rabat|sleva|desconto|descuento|sconto|bonus|bio|vol\b/i;

/** the VAT rate: worked out from net + tax = total, else printed with % (the one with the biggest sum) */
export function findVat(rows: string[], amounts: number[], total?: number): string | undefined {
  const exact = total ? taxRate(total, amounts) : null;
  if (exact) return String(exact).replace('.', ',');
  const found: { rate: number; sure: number; sum: number }[] = [];
  for (const row of rows.filter((r) => !NOT_TAX.test(r))) {
    for (const m of row.matchAll(/(?<![\d.,])(\d{1,2})(?:[.,](\d{1,2}))?\s*%/g)) {
      const rate = parseFloat(m[1] + '.' + (m[2] ?? '0'));
      const tax = TAX.test(row);
      if (VAT_KNOWN.includes(rate) || (rate === 0 && tax))
        found.push({ rate, sure: Number(tax), sum: Math.max(0, ...money(row)) });
    }
  }
  const best = found.sort((a, b) => b.sum - a.sum || b.sure - a.sure)[0];
  return best ? String(best.rate).replace('.', ',') : undefined;
}

/* not euros: the person has to convert (the app keeps expenses in EUR) */
const CURRENCIES: [string, string][] = [
  ['pln|z[łl]', 'PLN'],
  ['czk|k[čc]', 'CZK'],
  ['huf|ft', 'HUF'],
  ['chf|sfr', 'CHF'],
  ['ron|lei', 'RON'],
  ['sek|dkk|nok', 'SEK/DKK/NOK'],
  ['gbp', 'GBP'],
  ['bgn|лв', 'BGN'], // i18n-ok: the Bulgarian currency sign as printed on receipts
];
/** the currency when it is not euro; many Swiss and Czech receipts also print the sum in euros, so the more frequent wins */
export function findCurrency(all: string): string | undefined {
  if (all.includes('£')) return 'GBP';
  const count = (list: string): number => all.match(currencyWord(list))?.length ?? 0;
  const euros = count('eur|euro') + (all.match(/€/g)?.length ?? 0);
  return CURRENCIES.find(([list]) => count(list) > euros)?.[1];
}
/* a currency may touch its amount: «259,60PLN», «EUR86,78» */
const currencyWord = (list: string): RegExp =>
  new RegExp('(?<!\\p{L})(?:' + list + ')(?!\\p{L})', 'giu');

/* how it was paid */
const CASH = words(
  'bar(?:geld|zahlung)?|cash|got[óo]wka|hotovos[tť]|hotov[ěe]|numer[áa]rio|dinheiro|efectivo|contant[ie]|esp[èe]ces|k[ée]szp[ée]nz',
);
const CARD = words(
  'karte|kartenzahlung|card|visa|master(?:card)?|maestro|debit|ec[- ]?karte|girocard|kart[aąouy]|cart[aã]o|tarjeta|carte|carta|bankomat|bancomat|multibanco|contactless|kontaktlos|bankk[áa]rtya|google pay|apple pay',
);
export function findPay(all: string): string | undefined {
  if (words('uta').test(all)) return 'UTA';
  if (CARD.test(all)) return 'Karte';
  return CASH.test(all) ? 'Bar' : undefined;
}
