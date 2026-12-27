/* ⛽ Where to fill up on the planned road: stations the tank still reaches, what each saves after its detour. */
import { type LatLng } from '../km';
import { type Plan } from './model';
import { avList, detOf } from './plan';

/** countries with official open prices (supabase/functions/fuel-prices) */
export const FUEL_CC = ['ES', 'FR'];
export interface Station {
  cc: string;
  g: LatLng;
  /** € per litre */
  p: number;
  name: string;
  town: string;
}
export interface Tank {
  /** litres now */
  l: number;
  size: number;
}
export interface Stop extends Station {
  /** km from the start of the route */
  km: number;
  /** extra km to the station and back to the road, about */
  detour: number;
  /** litres that fit in there */
  fill: number;
  /** € saved against the average on the way, the detour already taken off */
  gain: number;
}
export interface FuelAnswer {
  stops: Stop[];
  /** average price of the stations within reach */
  avg: number;
  /** how many of them */
  n: number;
}
export const TANK: Tank = { l: 30, size: 60 };
/** litres that stay in the tank */
const RESERVE = 5;
const SHOWN = 4;
/** roads are longer than the straight line */
const BEND = 1.3;
/** stations closer than this on the road count as one place */
const SAME_KM = 15;
const OFF_MAX_KM = 5;
const LINE_MAX = 600;
const KM_PER_DEG = 111.32;
const OLD_DAYS = 14;
const DAY_MS = 864e5;

/** the road as driven: avoided stretches replaced by their detours */
export function drivenLine(p: Plan): LatLng[] {
  const out: LatLng[] = [];
  let i = 0;
  for (const it of avList(p)) {
    const d = detOf(p, it);
    if (!d || d.i0 < i) continue;
    out.push(...p.route.co.slice(i, d.i0 + 1), ...d.pts);
    i = d.i1;
  }
  return [...out, ...p.route.co.slice(i)];
}
interface Line {
  pts: LatLng[];
  km: number[];
}
const flat = (a: LatLng, b: LatLng): number => {
  const y = (a[0] - b[0]) * KM_PER_DEG,
    x = (a[1] - b[1]) * KM_PER_DEG * Math.cos((a[0] * Math.PI) / 180);
  return Math.hypot(x, y);
};
/** at most <max> points, each with its km from the start (measured before thinning) */
export function measured(co: LatLng[], max = LINE_MAX): Line {
  const step = Math.max(1, Math.ceil(co.length / (max - 1))),
    out: Line = { pts: [], km: [] };
  let km = 0;
  co.forEach((p, i) => {
    if (i) km += flat(co[i - 1], p);
    if (i % step && i !== co.length - 1) return;
    out.pts.push(p);
    out.km.push(km);
  });
  return out;
}
/** how far the diesel lasts, km, with a reserve */
export const rangeKm = (t: Tank, l100: number): number =>
  l100 > 0 ? Math.max(0, ((t.l - RESERVE) / l100) * 100) : 0;

/** nearest place of the road: km from the start and distance off it */
function where(line: Line, g: LatLng): { km: number; off: number } {
  let km = 0,
    off = Infinity;
  for (let i = 1; i < line.pts.length; i++) {
    const [a, b] = [line.pts[i - 1], line.pts[i]],
      k = Math.cos((g[0] * Math.PI) / 180);
    const ax = (a[1] - g[1]) * k,
      ay = a[0] - g[0],
      dx = (b[1] - a[1]) * k,
      dy = b[0] - a[0];
    const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
    const d = Math.hypot(ax + t * dx, ay + t * dy) * KM_PER_DEG;
    if (d < off) {
      off = d;
      km = line.km[i - 1] + (line.km[i] - line.km[i - 1]) * t;
    }
  }
  return { km, off };
}

/** each place once: the best station of it */
function spread(stops: Stop[]): Stop[] {
  const out: Stop[] = [];
  for (const s of stops)
    if (out.length < SHOWN && !out.some((o) => Math.abs(o.km - s.km) < SAME_KM)) out.push(s);
  return out;
}

export function bestStops(line: Line, all: Station[], t: Tank, l100: number): FuelAnswer {
  const range = rangeKm(t, l100);
  const near = all
    .map((s) => ({ s, ...where(line, s.g) }))
    .filter((x) => x.off <= OFF_MAX_KM && x.km + x.off * BEND <= range);
  const avg = near.reduce((sum, x) => sum + x.s.p, 0) / (near.length || 1);
  const stops = near.map(({ s, km, off }): Stop => {
    const left = Math.max(0, t.l - (km * l100) / 100),
      fill = Math.max(0, t.size - left),
      detour = off * 2 * BEND;
    return { ...s, km, detour, fill, gain: (avg - s.p) * fill - ((detour * l100) / 100) * s.p };
  });
  stops.sort((a, b) => b.gain - a.gain);
  return { stops: spread(stops), avg, n: near.length };
}

/** what the server sends: [country, lat, lon, €, name, town, day of the price] */
export type RawStation = [string, number, number, number, string, string, string];
export const stationsOf = (raw: RawStation[], now: number): Station[] =>
  raw
    .filter((r) => !r[6] || now - Date.parse(r[6]) < OLD_DAYS * DAY_MS)
    .map(([cc, lat, lon, p, name, town]) => ({ cc, g: [lat, lon], p, name, town }));
