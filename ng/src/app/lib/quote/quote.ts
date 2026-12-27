/* 💶 A load from a chat against the driver's own van: does it fit, can he be there in time, what is left, the answer to send. */
import { type Vehicle } from '../status';
import { fromIso, isoDate } from '../dates';
import { type Offer } from './offer';
import { type Piece } from './cargo';
import { type When } from './when';

const num = (s: string): number => parseFloat(String(s).replace(',', '.')) || 0;
export interface Van {
  kg: number;
  l: number;
  w: number;
  h: number;
  doorW: number;
  doorH: number;
}
export const vanOf = (v: Vehicle): Van => ({
  kg: num(v.payload),
  l: num(v.length),
  w: num(v.width),
  h: num(v.height),
  doorW: num(v.rearW),
  doorH: num(v.rearH),
});

/** why a load does not fit: a translation key and its numbers */
export interface Reason {
  key: string;
  params: Record<string, string | number>;
}
const EURO: Piece = { n: 1, l: 120, w: 80, h: 0 };

/** through the back door and onto the floor, lying either way */
function pieceFits(p: Piece, v: Van): boolean {
  const doorW = v.doorW || v.w,
    height = v.doorH && v.h ? Math.min(v.doorH, v.h) : v.h || v.doorH;
  const lying = ([l, w]: [number, number]): boolean => (!v.l || l <= v.l) && (!doorW || w <= doorW);
  return (!p.h || !height || p.h <= height) && (lying([p.l, p.w]) || lying([p.w, p.l]));
}

/** empty = it fits as far as known (standing side by side, not stacked) */
export function problems(o: Offer, v: Van): Reason[] {
  const out: Reason[] = [];
  if (o.kg && v.kg && o.kg > v.kg) out.push({ key: 'pl.q.heavy', params: { kg: o.kg, max: v.kg } });
  const all = o.pieces.length ? o.pieces : o.pallets ? [{ ...EURO, n: o.pallets }] : [];
  const big = all.find((p) => !pieceFits(p, v));
  const max = [v.l, v.w, v.h].map((x) => x || '?').join(' × ');
  if (big)
    out.push({
      key: 'pl.q.big',
      params: { size: [big.l, big.w, big.h].filter(Boolean).join(' × '), max },
    });
  else if (v.l && v.w && all.reduce((s, p) => s + p.n * p.l * p.w, 0) > v.l * v.w)
    out.push({ key: 'pl.q.many', params: { max: v.l + ' × ' + v.w } });
  if (o.needs.includes('curtain')) out.push({ key: 'pl.q.curtain', params: {} });
  if (o.needs.includes('big')) out.push({ key: 'pl.q.bigVan', params: {} });
  return out;
}
/** «big» and «curtain» are wishes, weight and size are not */
export const HARD = ['pl.q.heavy', 'pl.q.big', 'pl.q.many'];

export interface Leg {
  km: number;
  min: number;
  toll: number;
}
const H = 60;
const BREAK_EVERY = 4.5 * H;
const BREAK = 45;
/** after so much driving a night of sleep */
const SHIFT = 10 * H;
const SLEEP = 7 * H;
/** minutes on the way with breaks and sleep */
export function withRests(min: number): number {
  const nights = Math.floor((min - 1) / SHIFT);
  return (
    min + Math.max(0, Math.floor((min - 1) / BREAK_EVERY)) * BREAK + Math.max(0, nights) * SLEEP
  );
}

const MS = 60_000;
/** the moment a day and time mean; without a day: today, or null when that time is already over */
function momentOf(w: When, now: Date): Date | null {
  if (!w.time) return null;
  const at = new Date((w.day || isoDate(now)) + 'T' + w.time + ':00');
  return !w.day && at < now ? null : at;
}
export interface Timing {
  /** when the van can be at the loading place */
  arrive: Date | null;
  late: boolean;
  /** the earliest unloading, with breaks and sleep */
  unload: Date | null;
  unloadLate: boolean;
  sunday: boolean;
}
export function timing(o: Offer, empty: Leg | null, load: Leg | null, now: Date): Timing {
  const wish = momentOf(o.load, now),
    arrive = empty ? new Date(now.getTime() + withRests(empty.min) * MS) : null,
    start = new Date(Math.max(arrive?.getTime() ?? now.getTime(), wish?.getTime() ?? 0)),
    unload = load ? new Date(start.getTime() + withRests(load.min) * MS) : null,
    end = o.unload.day ? momentOf({ ...o.unload, time: o.unload.time || '23:59' }, now) : null;
  const day = o.unload.day || (unload ? isoDate(unload) : '');
  return {
    arrive,
    late: !!wish && !!arrive && arrive > wish,
    unload,
    unloadLate: !!end && !!unload && unload > end,
    sunday: !!day && fromIso(day).getDay() === 0,
  };
}

/** tyres, oil, repairs, € per km */
const WEAR = 0.08;
const ROUND = 10;
export interface Money {
  diesel: number;
  toll: number;
  wear: number;
  all: number;
}
/** what the trip costs from here: the empty run and the load, no way back */
export function costs(empty: Leg | null, load: Leg, dieselKm: number): Money {
  const km = load.km + (empty?.km ?? 0),
    toll = load.toll + (empty?.toll ?? 0),
    diesel = km * dieselKm,
    wear = km * WEAR;
  return { diesel, toll, wear, all: diesel + toll + wear };
}
/** € per loaded km → a round price */
export const priceFor = (km: number, rate: number): number =>
  Math.ceil((km * rate) / ROUND) * ROUND;

/** what the message did not say and the driver should ask */
export type Missing = 'day' | 'kg' | 'size' | 'unload';
export function missing(o: Offer): Missing[] {
  const out: Missing[] = [];
  if (!o.load.day && !o.load.asap) out.push('day');
  if (!o.unload.day) out.push('unload');
  if (!o.kg) out.push('kg');
  if (!o.pieces.length && !o.pallets) out.push('size');
  return out;
}
