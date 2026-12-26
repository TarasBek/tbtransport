/* 📈 Earnings (trip prices) minus costs (expenses: net when VAT is reclaimed, else gross), for a period and the
   12 months before its end; costs per category, clients, unpaid trips, cabotage. Plain functions (no Angular). */
import { vrDef } from './expenses';
import { isoDate } from './dates';

interface ATrip {
  date: string;
  price: number;
  km: number;
  client: string;
  paid: boolean;
  from: string;
  to: string;
}
interface AExp {
  date: string;
  cat: string;
  amount: number;
  cost: number;
  back: number;
  liters: number;
}
export interface AData {
  trips: ATrip[];
  exps: AExp[];
}
interface Row {
  id: string;
  data: unknown;
}

const num = (v: unknown): number => {
  const n = parseFloat(
    String(v ?? '')
      .replace(/\s/g, '')
      .replace(',', '.'),
  );
  return Number.isFinite(n) ? n : 0;
};
const dated = (r: Row): r is { id: string; data: Record<string, unknown> } =>
  r.id !== 'settings' &&
  !!r.data &&
  /^\d{4}-\d\d-\d\d/.test(String((r.data as { date?: unknown }).date ?? ''));

export function analyticsData(trips: readonly Row[], exps: readonly Row[]): AData {
  return {
    trips: trips.filter(dated).map(({ data: d }) => ({
      date: String(d['date']).slice(0, 10),
      price: num(d['price']),
      km: num(d['km']),
      client: String(d['client'] ?? '').trim(),
      paid: !!d['paid'],
      from: String(d['from'] ?? ''),
      to: String(d['to'] ?? ''),
    })),
    exps: exps.filter(dated).map(({ data: d }) => {
      const amount = num(d['amount']),
        vat = d['vat'] == null ? 20 : num(d['vat']),
        cat = String(d['cat'] || 'Sonstiges');
      const net = amount / (1 + vat / 100),
        vr = d['vr'] == null ? vrDef(cat, vat) : !!d['vr'] && vat > 0;
      return {
        date: String(d['date']).slice(0, 10),
        cat,
        amount,
        cost: vr ? net : amount,
        back: vr ? amount - net : 0,
        liters: num(d['liters']),
      };
    }),
  };
}

/** month, quarter, year, own dates, cadence (work period) */
export type Mode = 'm' | 'q' | 'y' | 'c' | 'k';
export interface Range {
  a: string;
  b: string;
  mode: Mode;
  year: number;
  month: number;
  quarter: number;
}

/** the period `off` steps back from now (month, quarter, year), or the user's own dates */
export function range(mode: Mode, off: number, from = '', to = '', now = new Date()): Range {
  const y = now.getFullYear(),
    m = now.getMonth();
  if (mode === 'm') {
    const a = new Date(y, m + off, 1);
    return {
      a: isoDate(a),
      b: isoDate(new Date(y, m + off + 1, 0)),
      mode,
      year: a.getFullYear(),
      month: a.getMonth(),
      quarter: 0,
    };
  }
  if (mode === 'q') {
    const q0 = Math.floor(m / 3) + off,
      a = new Date(y, q0 * 3, 1);
    return {
      a: isoDate(a),
      b: isoDate(new Date(y, q0 * 3 + 3, 0)),
      mode,
      year: a.getFullYear(),
      month: 0,
      quarter: Math.floor(a.getMonth() / 3) + 1,
    };
  }
  if (mode === 'y')
    return {
      a: y + off + '-01-01',
      b: y + off + '-12-31',
      mode,
      year: y + off,
      month: 0,
      quarter: 0,
    };
  return {
    a: from || isoDate(new Date(y, m, 1)),
    b: to || isoDate(now),
    mode,
    year: 0,
    month: 0,
    quarter: 0,
  };
}

/** the period just before (the month / quarter / year before, or as many days before), for the ↑ ↓ comparison */
export function previous(r: Range): { a: string; b: string } {
  const end = new Date(r.a + 'T12:00:00');
  end.setDate(end.getDate() - 1);
  const start = new Date(r.a + 'T12:00:00');
  if (r.mode === 'c' || r.mode === 'k') {
    const days = Math.round((new Date(r.b).getTime() - new Date(r.a).getTime()) / 86_400_000) + 1;
    start.setDate(start.getDate() - days);
  } else start.setMonth(start.getMonth() - { m: 1, q: 3, y: 12 }[r.mode]);
  return { a: isoDate(start), b: isoDate(end) };
}

export interface Sum {
  trips: ATrip[];
  exps: AExp[];
  earn: number;
  cost: number;
  profit: number;
  km: number;
  back: number;
  diesel: number;
  liters: number;
}

export function sum(D: AData, a: string, b: string): Sum {
  const T = D.trips.filter((r) => r.date >= a && r.date <= b),
    E = D.exps.filter((r) => r.date >= a && r.date <= b);
  const add = <R>(L: R[], f: (r: R) => number): number => L.reduce((x, r) => x + f(r), 0);
  const dz = E.filter((r) => r.cat === 'Diesel'),
    earn = add(T, (r) => r.price),
    cost = add(E, (r) => r.cost);
  return {
    trips: T,
    exps: E,
    earn,
    cost,
    profit: earn - cost,
    km: add(T, (r) => r.km),
    back: add(E, (r) => r.back),
    diesel: add(dz, (r) => r.cost),
    liters: add(dz, (r) => r.liters),
  };
}

/** earned and spent per month, the 12 months up to `end` */
export function months12(
  D: AData,
  end: string,
): { y: number; m: number; earn: number; cost: number }[] {
  const e = new Date(end + 'T12:00:00');
  return Array.from({ length: 12 }, (_x, k) => {
    const i = 11 - k,
      a = new Date(e.getFullYear(), e.getMonth() - i, 1),
      b = new Date(e.getFullYear(), e.getMonth() - i + 1, 0),
      s = sum(D, isoDate(a), isoDate(b));
    return { y: a.getFullYear(), m: a.getMonth(), earn: s.earn, cost: s.cost };
  });
}

/** [name, sum] biggest first */
export function byKey<R>(
  L: readonly R[],
  key: (r: R) => string,
  val: (r: R) => number,
): [string, number, number][] {
  const m = new Map<string, [number, number]>();
  for (const r of L) {
    const k = key(r),
      x = m.get(k) ?? [0, 0];
    m.set(k, [x[0] + val(r), x[1] + 1]);
  }
  return [...m]
    .map(([k, [s, n]]): [string, number, number] => [k, s, n])
    .sort((a, b) => b[1] - a[1]);
}

/** cabotage: trips inside one foreign country in the last 7 days; the EU allows 3 */
export function cabotage(
  D: AData,
  home: string,
  today: string,
): { abroad: boolean; list: [string, number, string][] } {
  const cc = (s: string): string => /,\s*([A-Z]{2})\s*$/.exec(s)?.[1] ?? '';
  const t = new Date(today + 'T12:00:00');
  t.setDate(t.getDate() - 6);
  const since = isoDate(t),
    seen = new Map<string, string[]>();
  let abroad = false;
  for (const r of D.trips) {
    const a = cc(r.from),
      b = cc(r.to);
    if ((a && a !== home) || (b && b !== home)) abroad = true;
    if (!a || a !== b || a === home || r.date < since) continue;
    seen.set(a, [...(seen.get(a) ?? []), r.date]);
  }
  const list = [...seen].map(([c, d]): [string, number, string] => {
    const till = new Date(d.sort()[0] + 'T12:00:00');
    till.setDate(till.getDate() + 6);
    return [c, d.length, isoDate(till)];
  });
  return { abroad, list: list.sort((x, y) => y[1] - x[1]) };
}
