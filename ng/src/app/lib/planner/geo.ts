/* 📐 Small geometry helpers of the planner. */
import { distanceKm as hav, type LatLng } from '../km';

export type Rect = [number, number, number, number];
export const inRect = (g: LatLng, q: Rect) =>
  g[0] >= q[0] && g[0] <= q[2] && g[1] >= q[1] && g[1] <= q[3];
export const inAny = (g: LatLng, L: Rect[]) => L.some((q) => inRect(g, q));

/** points every <step> km along a line */
export function dens(pts: LatLng[], step: number): LatLng[] {
  if (!pts.length) return [];
  const o: LatLng[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1],
      b = pts[i],
      L = hav(a, b),
      m = Math.floor(L / step);
    for (let j = 1; j <= m; j++) {
      const f = (j * step) / L;
      o.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
    }
    if (L - m * step > 1e-6) o.push(b);
  }
  return o;
}
/** at most <max> points of a line, the last one kept */
export function thin<T>(pts: T[], max: number): T[] {
  if (pts.length <= max) return pts;
  const k = Math.ceil(pts.length / max),
    o: T[] = [];
  for (let i = 0; i < pts.length; i += k) o.push(pts[i]);
  o.push(pts[pts.length - 1]);
  return o;
}
/** the route point (every 3rd) closest to a place */
export function nearIdx(co: LatLng[], pt: LatLng): number {
  let best = 0,
    bd = 1e9;
  for (let i = 0; i < co.length; i += 3) {
    const d = hav(co[i], pt);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}
export const lineOf = (f: { geometry: { coordinates: [number, number][] } }): LatLng[] =>
  f.geometry.coordinates.map((c) => [c[1], c[0]]);
/** step back/forward along the route until <km> away from point i */
export function back(cum: number[], i: number, km: number): number {
  let j = i;
  while (j > 0 && cum[i] - cum[j] < km) j--;
  return j;
}
export function fwd(cum: number[], i: number, km: number): number {
  let j = i;
  while (j < cum.length - 1 && cum[j] - cum[i] < km) j++;
  return j;
}
