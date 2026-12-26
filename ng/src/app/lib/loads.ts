/* 📦 Plain rules of the loads exchange: which open loads a driver sees and in what order, the next step of a
   load, loading metres, the trust line. Same rules as the old app (shim/market/board-logic.ts, parts.tsx). */
import { type Load, type LoadInfo, type LoadStatus, type Trust } from './loads.model';

export interface Filters {
  q: string;
  date: 'all' | 'today' | 'tomorrow' | 'week';
  kmin: number;
  body: string;
  wmax: number;
  sort: 'near' | 'new' | 'price' | 'pkm' | 'date';
  back: boolean;
}
export const DATES: readonly Filters['date'][] = ['all', 'today', 'tomorrow', 'week'];
export const SORTS: readonly Filters['sort'][] = ['near', 'new', 'date', 'price', 'pkm'];
/** «loading closer than» choices, km (0 = any) */
export const RADII = [0, 50, 100, 200, 500] as const;
/** minimum €/km choices */
export const KMIN = [0.8, 1, 1.2, 1.5, 2] as const;
export const NO_FILTERS: Filters = {
  q: '',
  date: 'all',
  kmin: 0,
  body: 'any',
  wmax: 0,
  sort: 'near',
  back: false,
};
export interface BoardItem {
  l: Load;
  d: number | null;
}
type Pt = [number, number];

const DAY = 864e5;
const WEEK_DAYS = 7;
const BACK_KM = 150;
const FAR = 1e9;
const MIN = 6e4;

export const hay = (l: Load): string =>
  [l.from_label, l.to_label, l.company, l.other?.company, l.other?.name, l.info?.cargo]
    .concat((l.info?.stops ?? []).map((x) => x.label))
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

export const filterCount = (F: Filters): number =>
  [F.date !== 'all', F.kmin > 0, F.body !== 'any', F.wmax > 0, F.sort !== 'near'].filter(Boolean)
    .length;

const isoDay = (t: number): string =>
  new Date(t - new Date().getTimezoneOffset() * MIN).toISOString().slice(0, 10);

function passes(l: Load, F: Filters, now: number): boolean {
  const i = l.info ?? {},
    pk = l.price && l.km ? l.price / l.km : null,
    q = F.q.trim().toLowerCase();
  if (q && !q.split(/\s+/).every((w) => hay(l).includes(w))) return false;
  if (F.date === 'today' && l.load_date > isoDay(now)) return false;
  if (F.date === 'tomorrow' && l.load_date !== isoDay(now + DAY)) return false;
  if (F.date === 'week' && l.load_date > isoDay(now + WEEK_DAYS * DAY)) return false;
  if (F.kmin && (pk == null || pk < F.kmin)) return false;
  if (F.body !== 'any' && i.body && i.body !== 'any' && i.body !== F.body) return false;
  return !(F.wmax && l.weight && l.weight > F.wmax);
}

const ORDER: Record<Filters['sort'], (a: BoardItem, b: BoardItem, pos: boolean) => number> = {
  near: (a, b, pos) => (pos ? (a.d ?? 0) - (b.d ?? 0) : 0),
  new: (a, b) => String(b.l.created_at).localeCompare(String(a.l.created_at)),
  price: (a, b) => (b.l.price ?? 0) - (a.l.price ?? 0),
  pkm: (a, b) => (b.l.price ?? 0) / (b.l.km || FAR) - (a.l.price ?? 0) / (a.l.km || FAR),
  date: (a, b) => String(a.l.load_date).localeCompare(String(b.l.load_date)),
};

/** near the driver (or near where his trip ends, for a return load), his filters, personal offers first */
export function boardItems(
  board: Load[],
  o: {
    F: Filters;
    R: number;
    pos: Pt | null;
    back: Load | null;
    dist: (a: Pt, b: Pt) => number;
    now?: number;
  },
): BoardItem[] {
  const { F, R, pos, dist } = o,
    now = o.now ?? Date.now(),
    bk = o.back && F.back ? o.back : null;
  const from = (l: Load): Pt => [l.from_lat, l.from_lng];
  let L = board
    .map((l) => ({
      l,
      d: bk ? dist([bk.to_lat, bk.to_lng], from(l)) : pos ? dist(pos, from(l)) : null,
    }))
    .filter((x) =>
      bk
        ? x.d != null &&
          x.d <= BACK_KM &&
          (!bk.unload_date || !x.l.load_date || x.l.load_date >= bk.unload_date)
        : x.l.direct || !R || (x.d != null && x.d <= R),
    );
  L = L.filter(({ l }) => passes(l, F, now));
  const s = ORDER[F.sort];
  L.sort((a, b) => Number(!!b.l.direct) - Number(!!a.l.direct) || s(a, b, !!pos));
  if (bk) L.sort((a, b) => (a.d ?? 0) - (b.d ?? 0));
  return L;
}

/** payment terms a dispatcher can pick, days */
export const PAY_DAYS = [0, 7, 14, 30, 45, 60] as const;

export const active = (l: Load): boolean => ['taken', 'onway', 'loaded'].includes(l.status);

/** the driver's next step: [new status, translation key of the button] */
export const NEXT: Partial<Record<LoadStatus, [LoadStatus, string]>> = {
  taken: ['onway', 'loads.step.onway'],
  onway: ['loaded', 'loads.step.loaded'],
  loaded: ['delivered', 'loads.step.delivered'],
};

/** loading metres: floor area / 2.4 m */
export const ldm = (i: LoadInfo): number =>
  i.qty && i.l && i.w ? Math.round(((i.qty * i.l * i.w) / 24000) * 10) / 10 : 0;

/** what the cargo is: «Paper · 4 × Euro pallets · 120×80 cm · 800 kg · 1.6 LDM» (pack name comes translated) */
export function cargoLine(l: Load, packName: string): string {
  const i = l.info ?? {};
  return [
    i.cargo,
    i.qty && i.qty + ' × ' + packName,
    i.l && i.w && [i.l, i.w, i.h].filter(Boolean).join('×') + ' cm',
    l.weight && l.weight + ' kg',
    ldm(i) && ldm(i) + ' LDM',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** [translation key, params] for each reason to trust the other side */
export function trustParts(t: Trust | undefined): [string, Record<string, string | number>][] {
  if (!t) return [];
  const out: [string, Record<string, string | number>][] = [];
  if ((t.done ?? 0) >= 5 && !t.cancels) out.push(['loads.trust.reliable', {}]);
  if (t.verified) out.push(['loads.trust.verified', {}]);
  if (t.done) out.push(['loads.trust.done', { n: t.done }]);
  if (t.ins_until)
    out.push(['loads.trust.ins', { m: t.ins_until.slice(5, 7) + '.' + t.ins_until.slice(0, 4) }]);
  if (t.pay)
    out.push(
      t.pay.n
        ? ['loads.trust.payOk', { ok: t.pay.ontime, n: t.pay.n }]
        : ['loads.trust.payNone', {}],
    );
  if (t.pay?.late) out.push(['loads.trust.late', { n: t.pay.late }]);
  if (t.cancels) out.push(['loads.trust.cancels', { n: t.cancels }]);
  return out;
}

/** the database's error codes → translation keys */
const ERR = [
  'gone',
  'busy',
  'not_free',
  'too_many',
  'bad_phone',
  'bad_date',
  'need_order',
  'need_pod',
];
export const errKey = (code: string): string | null =>
  ERR.includes(code) ? 'loads.err.' + code : null;

/** a load's trip in the logbook: one id per load, so it is written only once */
export const tripIdOf = (l: Load): string => 'ld' + String(l.id).replace(/-/g, '').slice(0, 12);
export const orderNo = (l: Pick<Load, 'id' | 'created_at'>): string =>
  'TB-' +
  String(l.created_at || '')
    .slice(2, 10)
    .replace(/-/g, '') +
  '-' +
  String(l.id).slice(0, 4).toUpperCase();

/** what the driver's van costs per km: diesel from his own last 4 months, otherwise an average van */
export interface DriverCosts {
  cons: number;
  lp: number;
  tollKm: number;
  own: boolean;
}
const DEFAULT_COSTS: DriverCosts = { cons: 8.5, lp: 1.55, tollKm: 0.03, own: false };
const SINCE_DAYS = 120;
export function driverCosts(
  trips: { date?: string; km?: unknown }[],
  exps: { date?: string; cat?: string; amount?: unknown; vat?: unknown; liters?: unknown }[],
  now = Date.now(),
): DriverCosts {
  const since = isoDay(now - SINCE_DAYS * DAY),
    n = (v: unknown): number => parseFloat(String(v ?? '').replace(',', '.')) || 0,
    fresh = (d?: string): boolean => String(d ?? '').slice(0, 10) >= since;
  const km = trips.filter((t) => fresh(t.date)).reduce((a, t) => a + n(t.km), 0);
  let dl = 0,
    de = 0,
    toll = 0;
  for (const x of exps.filter((e) => fresh(e.date))) {
    const net = n(x.amount) / (1 + (x.vat == null ? 20 : n(x.vat)) / 100);
    if (x.cat === 'Diesel') {
      dl += n(x.liters);
      de += net;
    } else if (x.cat === 'Maut/Vignette') toll += net;
  }
  const cons = km > 500 && dl ? (dl / km) * 100 : 0,
    lp = dl ? de / dl : 0,
    own = cons >= 4 && cons <= 25;
  return {
    cons: own ? cons : DEFAULT_COSTS.cons,
    lp: lp >= 0.9 && lp <= 2.5 ? lp : DEFAULT_COSTS.lp,
    tollKm: km > 500 && toll / km <= 0.25 ? toll / km : DEFAULT_COSTS.tollKm,
    own,
  };
}

/** the logbook trip a delivered load becomes (once; what the driver changes there stays) */
export function tripOfLoad(l: Load, orderWord: string, now = new Date()): Record<string, unknown> {
  return {
    date: l.load_date,
    from: l.from_label,
    fromA: l.from_addr && l.from_addr !== l.from_label ? l.from_addr : '',
    to: l.to_label,
    toA: l.to_addr && l.to_addr !== l.to_label ? l.to_addr : '',
    km: l.km || 0,
    price: Number(l.agreed || l.price) || 0,
    client: l.other?.company || '',
    paid: false,
    note: orderWord + ' ' + orderNo(l),
    via: [],
    created: now.toISOString(),
    load: l.id,
  };
}

/** loads that start at the same place share one pin on the board map */
export const fromKey = (l: Pick<Load, 'from_lat' | 'from_lng'>): string =>
  l.from_lat + ',' + l.from_lng;
export function byStart<T extends { l: Load }>(items: T[]): Map<string, T[]> {
  const G = new Map<string, T[]>();
  for (const x of items) {
    const k = fromKey(x.l);
    G.set(k, [...(G.get(k) ?? []), x]);
  }
  return G;
}
