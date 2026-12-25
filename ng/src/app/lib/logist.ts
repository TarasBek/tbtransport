/* 🏢 Plain rules for the dispatcher's screens: list filters, what needs attention, when the driver arrives. */
import { distanceKm } from './km';
import { active } from './loads';
import { type DriverInvoice, type Load } from './loads.model';
import { buildXlsx, excelDate, S, type Cell, type CellObj } from './xlsx';
import { etaMinutes, ROAD_FACTOR } from './trip';

export type LgFilter = 'act' | 'open' | 'done' | 'all';
export const LG_FILTERS: readonly LgFilter[] = ['act', 'open', 'done', 'all'];
const openOrActive = (l: Load): boolean => l.status === 'open' || active(l);

export function inFilter(f: LgFilter, l: Load): boolean {
  if (f === 'act') return openOrActive(l);
  if (f === 'open') return l.status === 'open';
  if (f === 'done') return !openOrActive(l);
  return true;
}

/** a task for the dispatcher: [icon, translation key, params, route of the load, which tab] */
export type Task = [string, string, Record<string, string | number>, string, 'loads' | 'inv'];

export function tasksOf(
  M: Load[],
  today: string,
  unread: (id: string) => number,
  hm: (t: string) => string,
): Task[] {
  const T: Task[] = [];
  for (const l of M) {
    const r = l.from_label + ' → ' + l.to_label,
      bids = l.bids?.length ?? 0,
      n = unread(l.id);
    if (l.status === 'open' && bids) T.push(['🙋', 'lg.task.choose', { n: bids }, r, 'loads']);
    if (l.status === 'taken' && !l.order_ok_at) T.push(['✍️', 'lg.task.order', {}, r, 'loads']);
    if (n) T.push(['💬', 'lg.task.msgs', { n }, r, 'loads']);
    if (l.status === 'loaded' && l.at_to)
      T.push(['🟢', 'loads.arr.toLg', { t: hm(l.at_to) }, r, 'loads']);
    else if (['taken', 'onway'].includes(l.status) && l.at_from)
      T.push(['🟢', 'loads.arr.fromLg', { t: hm(l.at_from) }, r, 'loads']);
    if (l.status === 'delivered' && !l.pod?.length) T.push(['📷', 'lg.task.cmr', {}, r, 'loads']);
    if (l.inv && !l.paid_at && !l.pay_sent_at) {
      const late = l.inv.due < today;
      T.push([
        late ? '⚠️' : '🧾',
        late ? 'lg.task.invLate' : 'lg.task.inv',
        { no: l.inv.no, sum: l.inv.total, due: l.inv.due },
        r,
        'inv',
      ]);
    }
  }
  return T;
}

/** where the driver is going and about when: [km by road, minutes] (null without a position) */
export function etaOf(l: Load): [number, number] | null {
  if (l.pos_lat == null || l.pos_lng == null || !l.pos_at) return null;
  const to: [number, number] =
      l.status === 'loaded' ? [l.to_lat, l.to_lng] : [l.from_lat, l.from_lng],
    sk = distanceKm([l.pos_lat, l.pos_lng], to);
  return [Math.round(sk * ROAD_FACTOR), etaMinutes(sk)];
}

/** the first day of the period up to today: month, quarter or year */
export function periodStart(per: 'm' | 'q' | 'y', now = new Date()): Date {
  const y = now.getFullYear(),
    m = now.getMonth();
  return per === 'y'
    ? new Date(y, 0, 1)
    : per === 'q'
      ? new Date(y, m - (m % 3), 1)
      : new Date(y, m, 1);
}

/** the drivers' invoices as an Excel file for the accountant (German headers, as in the old app) */
export function invoicesXlsx(L: DriverInvoice[]): Uint8Array {
  const cell = (v: string | number, s: number): CellObj => ({ v, s }),
    dmy = (s?: string | null): string =>
      s ? String(s).slice(0, 10).split('-').reverse().join('.') : '';
  const head = [
    'Rechnung',
    'Datum',
    'Fällig',
    'Frachtführer',
    'UID',
    'Route',
    'Ladedatum',
    'Netto EUR',
    'USt EUR',
    'Brutto EUR',
    'IBAN',
    'Erhalten (Fahrer)',
    'Überwiesen (Disponent)',
  ];
  const rows: Cell[][] = [head.map((v) => cell(v, S.head))];
  for (const x of L)
    rows.push([
      x.inv.no,
      cell(excelDate(x.inv.date ?? ''), S.date),
      cell(excelDate(x.inv.due), S.date),
      x.company || x.name || '',
      x.vat || '',
      x.from_label + ' – ' + x.to_label,
      cell(excelDate(x.load_date), S.date),
      cell(Number(x.inv.net) || 0, S.eur),
      cell(Number(x.inv.vat) || 0, S.eur),
      cell(Number(x.inv.total) || 0, S.eur),
      x.inv.doc?.bank?.iban ?? '',
      x.paid_at ? dmy(x.paid_at) : '',
      x.pay_sent_at ? dmy(x.pay_sent_at) : '',
    ]);
  return buildXlsx([
    {
      name: 'Rechnungen',
      freeze: true,
      widths: [14, 12, 12, 28, 16, 40, 12, 12, 10, 12, 26, 16, 18],
      rows,
    },
  ]);
}
