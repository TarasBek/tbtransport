/* 🧾 An invoice made from trips of the journal: who gets it, its lines, its number. Plain functions (no UI). */
import { isoDate, fromIso } from './dates';
import { type InvoiceDoc, type Party } from './docs.model';
import { ccOf } from './firm';
import { nextNo, totals, vatRule } from './invoice';
import { type Parcel } from './parcel';
import { dmy } from './pdf';
import { short, ttSplit } from './trips';

/** a client as it is kept for the next invoice; `client` – how he is called in the journal */
export interface Buyer {
  client: string;
  company: string;
  addr: string;
  zip: string;
  city: string;
  country: string;
  vat: string;
  days: number;
  /** quick payment: the client pays at once and keeps this many % */
  off?: number;
  /** the days to pay run from the day the client gets the documents, not from the invoice date */
  fromDocs?: boolean;
  /** not on the invoice: whom to write or call */
  email?: string;
  phone?: string;
}
export interface BillTrip {
  id: string;
  date: string;
  from: string;
  to: string;
  via: { c: string; a: string }[];
  price: number;
}
export interface BillDraft {
  no: string;
  date: string;
  buyer: Buyer;
  trips: string[];
}
/** what is stored for an invoice: the finished document and the draft it came from */
export interface Bill extends BillDraft {
  doc: InvoiceDoc;
  /** the day the client got the documents */
  got?: string;
}
/** when the money is due; day null – nobody said yet that the client has the documents */
export interface PayTag {
  no: string;
  day: string | null;
  late: boolean;
  fromDocs: boolean;
  /** the documents are followed and have not arrived yet */
  onWay: boolean;
}
export interface BillSeller {
  party: Party;
  bank: { iban?: string; bic?: string; bank?: string; small?: boolean };
}
export interface BillCounter {
  y?: string;
  n?: number;
  /** what stands before the year: «RE-» */
  p?: string;
}

const PREFIX = 'RE-';
const DAYS = 7;
/** what clients usually keep for a quick payment, % */
export const QUICK_PCT = 5;
/** «PL», «AT» …; Greek tax numbers start with EL, not GR */
const CC = /^[A-Z]{2}$/;

function addDays(iso: string, n: number): string {
  const d = fromIso(iso);
  d.setDate(d.getDate() + n);
  return isoDate(d);
}

export const blankBuyer = (client = ''): Buyer => ({
  client,
  company: client,
  addr: '',
  zip: '',
  city: '',
  country: '',
  vat: '',
  days: DAYS,
});

const same = (a: string, b: string): boolean =>
  !!a.trim() && a.trim().toLowerCase() === b.trim().toLowerCase();
export const findBuyer = (list: readonly Buyer[], client: string): Buyer | undefined =>
  list.find((b) => same(b.client, client)) ?? list.find((b) => same(b.company, client));
/** the list with this client in it once, the newest first */
export const withBuyer = (list: readonly Buyer[], b: Buyer): Buyer[] => [
  b,
  ...list.filter((x) => !same(x.company, b.company) && !same(x.client, b.client)),
];
/** the names to choose from: my logists, and clients kept from invoices that are not among them */
export const clientNames = (logists: readonly string[], buyers: readonly Buyer[]): string[] => [
  ...logists,
  ...buyers
    .filter((b) => !logists.some((n) => same(n, b.client) || same(n, b.company)))
    .map((b) => b.client || b.company),
];

/** the day typed by hand counts more than the one the carrier told */
export function payTag(b: Bill, today: string, parcel?: Parcel): PayTag {
  const fromDocs = !!b.buyer.fromDocs,
    got = b.got || parcel?.delivered,
    day = !fromDocs ? b.doc.due : got ? addDays(got, b.buyer.days) : null;
  return { no: b.no, day, late: !!day && day < today, fromDocs, onWay: !!parcel && !got };
}

export function suggestNo(counter: BillCounter | null, today: string): string {
  return (counter?.p ?? PREFIX) + nextNo(counter, today).no;
}
/** «RE-2026-014» → the next one will be 015; a number written in another way does not move the counter */
export function counterOf(no: string): BillCounter | null {
  const m = no.trim().match(/^(.*?)(\d{4})-(\d+)$/);
  return m ? { p: m[1], y: m[2], n: Number(m[3]) } : null;
}

/** a deleted invoice was the last one: the counter goes one back, so its number is given again; otherwise null */
export function counterBefore(no: string, now: BillCounter | undefined): BillCounter | null {
  const c = counterOf(no);
  return c?.n && c.y === now?.y && c.n === now?.n ? { ...c, n: c.n - 1 } : null;
}

/** what is wrong (a translation key), or null */
export function billProblem(d: BillDraft): string | null {
  const b = d.buyer;
  if (!d.trips.length) return 'bill.err.trips';
  if (!d.no.trim() || !d.date) return 'bill.err.no';
  if (!b.company.trim() || !b.addr.trim() || !b.city.trim()) return 'bill.err.buyer';
  return CC.test(b.country) ? null : 'firm.err.country';
}

export const billVat = (s: BillSeller, b: Buyer): ReturnType<typeof vatRule> =>
  vatRule(ccOf({ vat: s.party.vat, firm: s.party }) || 'AT', b.country, !!b.vat, !!s.bank.small);

/** Linz, AT → München, DE is international; Linz → Wien is not */
function serviceName(x: BillTrip): string {
  const cc = [x.from, x.to].map((c) => ttSplit(c).cc);
  return cc[0] && cc[0] === cc[1] ? 'Güterbeförderung' : 'Internationale Güterbeförderung';
}
const routeOf = (x: BillTrip): string =>
  [x.from, ...x.via.map((v) => v.c || v.a), x.to].map(short).join(' – ');

const cents = (n: number): number => Math.round(n * 100);
/** the trips summed in cents (0.1 + 0.2 is not 0.3), less the discount for a quick payment */
export function billNet(
  prices: readonly number[],
  pct = 0,
): { gross: number; cut: number; net: number } {
  const gross = prices.reduce((n, x) => n + cents(x), 0),
    cut = Math.round((gross * pct) / 100);
  return { gross: gross / 100, cut: cut / 100, net: (gross - cut) / 100 };
}

export function makeBill(d: BillDraft, all: readonly BillTrip[], s: BillSeller): InvoiceDoc {
  const trips = all
      .filter((x) => d.trips.includes(x.id))
      .sort((a, b) => a.date.localeCompare(b.date)),
    rule = billVat(s, d.buyer),
    b = d.buyer,
    { gross, cut, net } = billNet(
      trips.map((x) => x.price),
      b.off,
    );
  return {
    no: d.no.trim(),
    date: d.date,
    due: addDays(d.date, b.days),
    ...(b.fromDocs ? { dueDays: b.days } : {}),
    service: trips[0]?.date ?? d.date,
    serviceTo: trips[trips.length - 1]?.date ?? d.date,
    seller: s.party,
    buyer: { ...EMPTY, ...pick(b) },
    lines: trips.map((x) => ({
      text: serviceName(x) + '\n' + dmy(x.date) + ' · ' + routeOf(x),
      net: x.price,
    })),
    ...(b.off && cut ? { cut: { pct: b.off, gross, sum: cut } } : {}),
    rate: rule.rate,
    note: rule.note,
    ...totals(net, rule.rate),
    bank: {
      iban: s.bank.iban,
      bic: s.bank.bic,
      bank: s.bank.bank,
      name: s.party.company || s.party.name,
    },
  };
}
const EMPTY: Party = {
  company: '',
  name: '',
  phone: '',
  vat: '',
  email: '',
  addr: '',
  zip: '',
  city: '',
  country: '',
  vies: '',
  gisa: '',
};
const pick = ({ company, addr, zip, city, country, vat }: Buyer): Partial<Party> => ({
  company,
  addr,
  zip,
  city,
  country,
  vat,
});

/** the words of the document, the same on screen and in the PDF */
const countryDe = (cc: string): string => {
  const c = cc === 'EL' ? 'GR' : cc;
  return CC.test(c) ? (new Intl.DisplayNames(['de'], { type: 'region' }).of(c) ?? c) : c;
};
/** the old way of writing it: A-1100 Wien, D-80331 München */
const POST_CC: Record<string, string> = { AT: 'A', DE: 'D' };
export const senderLine = (p: Party): string =>
  p.addr +
  ' - ' +
  (p.country ? (POST_CC[p.country] ?? p.country) + '-' : '') +
  [p.zip, p.city].join(' ').trim();
export const buyerLines = (p: Party): string[] =>
  [
    p.company,
    p.addr,
    [p.zip, p.city].filter(Boolean).join(' '),
    countryDe(p.country).toUpperCase(),
    p.vat ? 'UID VAT: ' + p.vat : '',
  ].filter(Boolean);
export const serviceText = (o: InvoiceDoc): [string, string] =>
  o.serviceTo && o.serviceTo !== o.service
    ? ['Leistungszeitraum', dmy(o.service) + ' – ' + dmy(o.serviceTo)]
    : ['Leistungsdatum', dmy(o.service)];
export const dueText = (o: InvoiceDoc): [string, string] =>
  o.dueDays === undefined
    ? ['Fälligkeitsdatum', dmy(o.due)]
    : [
        'Zahlungsziel',
        o.dueDays + (o.dueDays === 1 ? ' Tag' : ' Tage') + ' nach Erhalt der Dokumente',
      ];
/** 4797.5 → «4.797,50 €» */
export const eurDe = (n: number): string =>
  n.toLocaleString('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    useGrouping: true,
  }) + ' €';
/** «Nachlass 2,5 %» */
export const cutText = (c: { pct: number }): string =>
  'Nachlass ' + c.pct.toLocaleString('de-DE') + ' %';
/** the small print below: rows of [label, value] */
export function footRows(o: InvoiceDoc): [string, string][][] {
  const s = o.seller,
    k = o.bank ?? {};
  const rows: [string, string][][] = [
    [
      [s.company || s.name, senderLine(s)],
      ['E-Mail:', s.email],
      ['Telefon:', s.phone && '+' + s.phone.replace(/^\+/, '')],
    ],
    [
      ['UID:', s.vat],
      ['Bank:', k.bank ?? ''],
      ['Kontoinhaber:', k.name ?? ''],
      ['BIC:', k.bic ?? ''],
    ],
    [['IBAN:', k.iban ?? '']],
  ];
  return rows.map((r) => r.filter((x) => x[1])).filter((r) => r.length);
}
