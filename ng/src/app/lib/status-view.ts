/* 👀 What the logists' page shows (the public status link): how far the trip is, the plan ahead, the van,
   the firm, the load offer sent by WhatsApp. Same rules as the old status page. Plain functions (no Angular). */
import { type City } from './cities';
import { positionOf } from './cities';
import { distanceKm, type LatLng } from './km';
import { routeKey } from './status-routes';
import { type Effective, type Firm, type PlanItem, type StatusState, type Vehicle } from './status';

const DAY_MS = 86_400_000;
/** a straight line is about this much shorter than the road */
export const ROAD_FACTOR = 1.25;
/** the nearest town counts only this close, km */
const NEAR_KM = 36;
/** only the bigger towns (the list starts with them) are looked at for «near» */
const NEAR_SCAN = 4000;

/** the plan from today on: not done, not over, by start */
export const upcoming = (s: StatusState, td: string): PlanItem[] =>
  s.plan
    .filter((p) => !p.done && (p.end || p.start || '9999') >= td)
    .sort((a, b) => (a.start || '').localeCompare(b.start || ''));

/** a saved road (with its running length in km), or null when the trip has none */
export interface Road {
  p: LatLng[];
  km: number;
  run: number[];
}
export function roadOf(s: StatusState, from: string, to: string): Road | null {
  const r = s.routes[routeKey(from, to)];
  if (!r || !r.p || r.p.length < 2) return null;
  const run = [0];
  for (let i = 1; i < r.p.length; i++) run.push(run[i - 1] + distanceKm(r.p[i - 1], r.p[i]));
  return { p: r.p, km: r.km || run[run.length - 1], run };
}

/** the point at a share of the road, and the index of the next road point */
export function roadAt(r: Road, share: number): { pt: LatLng; i: number } {
  const tot = r.run[r.run.length - 1],
    d = Math.max(0, Math.min(1, share)) * tot;
  let i = 1;
  while (i < r.run.length - 1 && r.run[i] < d) i++;
  const a = r.p[i - 1],
    b = r.p[i],
    seg = r.run[i] - r.run[i - 1],
    k = seg > 0 ? (d - r.run[i - 1]) / seg : 0;
  return { i, pt: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k] };
}

/** «Linz, AT» of the nearest bigger town, '' when none is close */
export function nearestTown(list: readonly City[], pt: LatLng): string {
  let best: City | null = null,
    bd = NEAR_KM;
  for (let i = 0; i < NEAR_SCAN && i < list.length; i++) {
    const x = list[i];
    if (!x.g) continue;
    const d = distanceKm(pt, x.g);
    if (d < bd) [bd, best] = [d, x];
  }
  return best ? best.n + ', ' + best.c : '';
}

export interface Trip {
  from: string;
  to: string;
  startDT: Date | null;
  endDT: Date | null;
}
export interface Progress {
  phase: 'before' | 'on' | 'done';
  /** 0…1 */
  share: number;
  leftMs: number;
  near: string;
  kmToGo: number | null;
}

/** how far the van is on its trip, by the schedule (not GPS) */
export function progress(t: Trip, now: number, road: Road | null, list: readonly City[]): Progress {
  const a = t.startDT?.getTime() ?? now,
    b = t.endDT?.getTime() ?? now;
  const p = b > a ? (now - a) / (b - a) : 1,
    share = Math.max(0, Math.min(1, p));
  const out: Progress = { phase: 'on', share, leftMs: b - now, near: '', kmToGo: null };
  if (p < 0) return { ...out, phase: 'before' };
  if (p >= 1) return { ...out, phase: 'done' };
  if (road) {
    out.near = nearestTown(list, roadAt(road, share).pt);
    out.kmToGo = Math.round(road.km * (1 - share));
    return out;
  }
  const c1 = positionOf(list, t.from),
    c2 = positionOf(list, t.to);
  if (c1 && c2) {
    out.near = nearestTown(list, [
      c1[0] + (c2[0] - c1[0]) * share,
      c1[1] + (c2[1] - c1[1]) * share,
    ]);
    out.kmToGo = Math.round(distanceKm(c1, c2) * ROAD_FACTOR * (1 - share));
  }
  return out;
}

/** a status typed by hand more than a day ago may be old news */
export const isStale = (e: Effective, s: StatusState, now: number): boolean =>
  !e.auto && now - new Date(s.updated).getTime() > DAY_MS;

/** one line of a card: translation key of the label, and the value */
export interface Row {
  key: string;
  value: string;
}
const dash = (x: string): string => x || '–';

export function vehicleRows(v: Vehicle): Row[] {
  const rows: [string, boolean, string][] = [
    ['pub.payload', !!v.payload, v.payload + ' kg'],
    [
      'pub.cargo',
      !!(v.length || v.width || v.height),
      [v.length, v.width, v.height].map(dash).join(' × ') + ' cm',
    ],
    ['pub.between', !!v.between, v.between + ' cm'],
    ['pub.volume', !!v.volume, v.volume + ' m³'],
    ['pub.pallets', !!v.pallets, v.pallets + ' × 120×80'],
    ['pub.rear', !!(v.rearW || v.rearH), dash(v.rearW) + ' × ' + dash(v.rearH) + ' cm'],
    ['pub.side', !!(v.sideW || v.sideH), dash(v.sideW) + ' × ' + dash(v.sideH) + ' cm'],
    ['pub.sill', !!v.sill, v.sill + ' cm'],
    ['pub.equip', !!v.equipment, v.equipment],
  ];
  return rows.filter((r) => r[1]).map(([key, , value]) => ({ key, value }));
}

export function firmRows(f: Firm): Row[] {
  const keys: [keyof Firm, string][] = [
    ['name', 'pub.cName'],
    ['addr', 'pub.cAddr'],
    ['uid', 'pub.cUid'],
    ['cmr', 'pub.cCmr'],
    ['other', 'pub.cOther'],
  ];
  return keys.filter(([k]) => f[k]).map(([k, key]) => ({ key, value: f[k] }));
}

export interface Offer {
  from: string;
  to: string;
  date: string;
  time: string;
  weight: string;
  size: string;
  price: string;
  note: string;
  contact: string;
}
export const BLANK_OFFER: Offer = {
  from: '',
  to: '',
  date: '',
  time: '',
  weight: '',
  size: '',
  price: '',
  note: '',
  contact: '',
};

/* The message stays in German, as in the old page: the driver reads it, whatever language the logist uses. */
// i18n-ok: the WhatsApp message is always German
const OFFER_DE = {
  load: 'Ladungsangebot',
  extra: 'Zuladungsangebot (unterwegs {r})',
  from: 'Von',
  to: 'Nach',
  date: 'Ladedatum',
  time: 'Ladezeit',
  weight: 'Gewicht',
  size: 'Maße/Paletten',
  price: 'Preis',
  note: 'Hinweis',
  contact: 'Kontakt',
};

/** the WhatsApp text of a load offer; extraRoute = the trip when it is an offer for an additional load */
export function offerText(o: Offer, extraRoute: string): string {
  const D = OFFER_DE,
    L = [extraRoute ? D.extra.replace('{r}', extraRoute) : D.load];
  L.push(D.from + ': ' + o.from, D.to + ': ' + o.to);
  if (o.date) L.push(D.date + ': ' + o.date.split('-').reverse().join('.'));
  if (o.time) L.push(D.time + ': ' + o.time);
  if (o.weight) L.push(D.weight + ': ' + o.weight + ' kg');
  if (o.size) L.push(D.size + ': ' + o.size);
  if (o.price) L.push(D.price + ': ' + o.price + ' €');
  if (o.note) L.push(D.note + ': ' + o.note);
  if (o.contact) L.push(D.contact + ': ' + o.contact);
  return L.join('\n');
}

export const digits = (p: string): string => String(p || '').replace(/\D/g, '');

/** wa.me link to the driver, with a ready message when given */
export const waLink = (phone: string, text?: string): string =>
  'https://wa.me/' + digits(phone) + (text ? '?text=' + encodeURIComponent(text) : '');
