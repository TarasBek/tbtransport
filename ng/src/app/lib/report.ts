/* 📊 Excel report for the accountant: trips and expenses of one period (moved from shim/report.js).
   Headings are German on purpose: the file goes to an Austrian accounting office. */
import { buildXlsx, colName, excelDate, S, type Cell, type CellObj, type Sheet } from './xlsx';

type Data = Record<string, unknown> & { date: string };
export interface Row {
  id: string;
  data: Data;
}
export interface ReportIn {
  a: string;
  b: string;
  trips: readonly { id: string; data: unknown }[];
  exps: readonly { id: string; data: unknown }[];
  /** file id → link (CMR scans, receipts) */
  urls?: Map<string, string>;
  num: (v: unknown) => number;
  vatBack: (cat: string, vat: number) => boolean;
}

const r2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;
const eur = (v: number): CellObj => ({ v: r2(v), s: S.eur });
const bold = (v: string): CellObj => ({ v, s: S.bold });
const dmy = (s: string): string => s.split('-').reverse().join('.');
const str = (v: unknown): string => String(v ?? '');
const files = (r: Row, k: string): { id: string }[] =>
  Array.isArray(r.data[k]) ? (r.data[k] as { id: string }[]) : [];
const maxFiles = (L: Row[], k: string, on: string): number =>
  Math.max(
    L.some((r) => r.data[on] && !files(r, k).length) ? 1 : 0,
    ...L.map((r) => files(r, k).length),
  );
const total = (col: number, n: number, v: number, s: number): CellObj => ({
  v: r2(v),
  f: `SUM(${colName(col)}2:${colName(col)}${n + 1})`,
  s,
});
const heads = (L: string[], label: string, n: number): CellObj[] =>
  [...L, ...Array.from({ length: n }, (_x, i) => label + ' ' + (i + 1))].map((v) => ({
    v,
    s: S.head,
  }));
const place = (c: unknown, s: unknown): string =>
  [s, c]
    .map((x) => str(x).trim())
    .filter(Boolean)
    .join(', ');

function fileCells(o: ReportIn, r: Row, k: string, on: string, label: string): Cell[] {
  const L = files(r, k);
  if (!L.length) return r.data[on] ? ['im Google Drive'] : [];
  return L.map((f, i) => {
    const u = o.urls?.get(f.id);
    return u
      ? { v: label + ' ' + (i + 1), s: S.link, link: u }
      : label + ' ' + (i + 1) + ' (in der App)';
  });
}

function inPeriod(o: ReportIn, L: readonly { id: string; data: unknown }[]): Row[] {
  const ok = (r: { id: string; data: unknown }): r is Row => {
    const d = str((r.data as { date?: unknown } | null)?.date);
    return (
      r.id !== 'settings' &&
      r.id !== 'logists' &&
      /^\d{4}-\d\d-\d\d/.test(d) &&
      d.slice(0, 10) >= o.a &&
      d.slice(0, 10) <= o.b
    );
  };
  return L.filter(ok).sort(
    (x, y) => x.data.date.localeCompare(y.data.date) || x.id.localeCompare(y.id),
  );
}

const TRIP_HEADS = [
  'Datum',
  'Von',
  'Nach',
  'Zwischenstopps',
  'km',
  'Preis netto EUR',
  'Kunde',
  'Bezahlt',
  'Rechnung',
  'Notiz',
];

// eslint-disable-next-line max-lines-per-function -- one sheet = one table layout, kept in one place so the Excel file stays the same as the old app's
function tripSheet(o: ReportIn, T: Row[]): { sheet: Sheet; km: number; inc: number; open: number } {
  const nc = maxFiles(T, 'cmr', 'cmrOn');
  let km = 0,
    inc = 0,
    open = 0;
  const rows: Cell[][] = [heads(TRIP_HEADS, 'CMR', nc)];
  for (const r of T) {
    const d = r.data,
      k = Math.round(o.num(d['km'])),
      p = r2(o.num(d['price']));
    km += k;
    inc += p;
    if (!d['paid']) open += p;
    const via = (Array.isArray(d['via']) ? (d['via'] as { c?: string; a?: string }[]) : [])
      .map((v) => place(v?.c, v?.a))
      .filter(Boolean)
      .join(' → ');
    rows.push([
      { v: excelDate(d.date), s: S.date },
      place(d['from'], d['fromA']),
      place(d['to'], d['toA']),
      via,
      { v: k, s: S.int },
      eur(p),
      str(d['client']),
      d['paid'] ? 'ja' : 'nein',
      str(d['inv']),
      str(d['note']),
      ...fileCells(o, r, 'cmr', 'cmrOn', 'CMR'),
    ]);
  }
  if (T.length)
    rows.push([
      bold('Summe'),
      null,
      null,
      null,
      total(4, T.length, km, S.intB),
      total(5, T.length, inc, S.eurB),
    ]);
  return {
    sheet: {
      name: 'Fahrten',
      freeze: true,
      widths: [12, 34, 34, 30, 9, 16, 24, 9, 14, 28, ...Array<number>(nc).fill(16)],
      rows,
    },
    km,
    inc,
    open,
  };
}

interface ExpSums {
  br: number;
  vo: number;
  cats: Record<string, [number, number, number]>;
}

const EXP_HEADS = [
  'Datum',
  'Kategorie',
  'Lieferant',
  'Brutto EUR',
  'USt %',
  'Netto EUR',
  'USt EUR',
  'Vorsteuer EUR',
  'Zahlung',
  'Liter',
  'km-Stand',
  'Notiz',
];

// eslint-disable-next-line max-lines-per-function -- one sheet = one table layout, kept in one place so the Excel file stays the same as the old app's
function expenseSheet(o: ReportIn, E: Row[]): { sheet: Sheet } & ExpSums {
  const nf = maxFiles(E, 'files', 'fileOn'),
    cats: ExpSums['cats'] = {};
  let br = 0,
    ne = 0,
    us = 0,
    vo = 0;
  const rows: Cell[][] = [heads(EXP_HEADS, 'Beleg', nf)];
  for (const r of E) {
    const d = r.data,
      cat = str(d['cat'] || 'Sonstiges'),
      vat = d['vat'] == null ? 20 : o.num(d['vat']),
      g = r2(o.num(d['amount'])),
      n = r2(g / (1 + vat / 100)),
      u = r2(g - n);
    const back = (d['vr'] == null ? o.vatBack(cat, vat) : !!d['vr'] && vat > 0) ? u : 0;
    br += g;
    ne += n;
    us += u;
    vo += back;
    const c = (cats[cat] ??= [0, 0, 0]);
    c[0] += g;
    c[1] += n;
    c[2] += back;
    const liters = o.num(d['liters']),
      odo = o.num(d['odo']);
    rows.push([
      { v: excelDate(d.date), s: S.date },
      cat,
      str(d['vendor']),
      eur(g),
      vat,
      eur(n),
      eur(u),
      eur(back),
      str(d['pay']),
      liters ? eur(liters) : '',
      odo ? { v: odo, s: S.int } : '',
      str(d['note']),
      ...fileCells(o, r, 'files', 'fileOn', 'Beleg'),
    ]);
  }
  if (E.length)
    rows.push([
      bold('Summe'),
      null,
      null,
      total(3, E.length, br, S.eurB),
      null,
      total(5, E.length, ne, S.eurB),
      total(6, E.length, us, S.eurB),
      total(7, E.length, vo, S.eurB),
    ]);
  return {
    sheet: {
      name: 'Ausgaben',
      freeze: true,
      widths: [12, 18, 28, 12, 8, 12, 11, 14, 14, 9, 11, 28, ...Array<number>(nf).fill(16)],
      rows,
    },
    br,
    vo,
    cats,
  };
}

export function reportSheets(o: ReportIn): { trips: number; exps: number; sheets: Sheet[] } {
  const T = inPeriod(o, o.trips),
    E = inPeriod(o, o.exps),
    t = tripSheet(o, T),
    e = expenseSheet(o, E);
  const su: Cell[][] = [
    [bold('TB Transport – Bericht')],
    ['Zeitraum', dmy(o.a) + ' – ' + dmy(o.b)],
    [],
    ['Fahrten', { v: T.length, s: S.int }],
    ['Kilometer', { v: t.km, s: S.int }],
    ['Einnahmen netto EUR', eur(t.inc)],
    ['davon offen EUR', eur(t.open)],
    [],
    ['Ausgaben brutto EUR', eur(e.br)],
    ['Vorsteuer EUR', eur(e.vo)],
    ['Ausgaben ohne Vorsteuer EUR', eur(e.br - e.vo)],
    [bold('Ergebnis EUR'), { v: r2(t.inc - e.br + e.vo), s: S.eurB }],
    [],
    ['Kategorie', 'Brutto EUR', 'Netto EUR', 'Vorsteuer EUR'].map((v) => ({ v, s: S.head })),
    ...Object.entries(e.cats)
      .sort((x, y) => y[1][0] - x[1][0])
      .map(([c, v]): Cell[] => [c, eur(v[0]), eur(v[1]), eur(v[2])]),
  ];
  return {
    trips: T.length,
    exps: E.length,
    sheets: [{ name: 'Übersicht', widths: [32, 24, 14, 14], rows: su }, t.sheet, e.sheet],
  };
}

export const reportFile = (o: ReportIn): { trips: number; exps: number; bytes: Uint8Array } => {
  const r = reportSheets(o);
  return { trips: r.trips, exps: r.exps, bytes: buildXlsx(r.sheets) };
};
