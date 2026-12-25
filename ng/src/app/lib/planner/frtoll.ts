/* 🇫🇷 Exact French tolls from the official APRR/AREA tariff tables (frtoll.json, loaded by the planner service). */
import { type FrSeg, type Route } from './model';
import { type LatLng } from '../km';

/** st: [name, points, main-line barrier?]; p: [from, to, class 1, class 2]; o: [station, class 1, class 2] (open system) */
export interface FrTollData {
  st: [string, LatLng[], number?][];
  p: [number, number, number, number][];
  o: [number, number, number][];
}
export interface FrTolls {
  st: FrTollData['st'];
  pair: Map<string, [number, number]>;
  open: Map<number, [number, number]>;
}
export function frTolls(d: FrTollData): FrTolls {
  return {
    st: d.st,
    pair: new Map(d.p.map((x) => [x[0] + '|' + x[1], [x[2], x[3]]])),
    open: new Map(d.o.map((x) => [x[0], [x[1], x[2]]])),
  };
}

/** «PEAGE DE VILLEFRANCHE» → «Peage De Villefranche» */
export const nice = (n: string) =>
  String(n)
    .toLowerCase()
    .replace(/(^|[\s\-/'(])([a-zà-ÿ])/g, (_m, a: string, b: string) => a + b.toUpperCase());

function bounds(co: LatLng[]) {
  let la0 = 90,
    la1 = -90,
    lo0 = 180,
    lo1 = -180;
  for (const p of co) {
    la0 = Math.min(la0, p[0]);
    la1 = Math.max(la1, p[0]);
    lo0 = Math.min(lo0, p[1]);
    lo1 = Math.max(lo1, p[1]);
  }
  return { la0, la1, lo0, lo1 };
}

/** distance (km) from a station point to the route segment a→b */
function segDist(pt: LatLng, a: LatLng, b: LatLng): number {
  const cl = Math.cos((pt[0] * Math.PI) / 180);
  const ax = (a[1] - pt[1]) * 111.32 * cl,
    ay = (a[0] - pt[0]) * 110.57,
    bx = (b[1] - pt[1]) * 111.32 * cl,
    by = (b[0] - pt[0]) * 110.57;
  const dx = bx - ax,
    dy = by - ay,
    L = dx * dx + dy * dy;
  const t = Math.max(0, Math.min(1, L ? -(ax * dx + ay * dy) / L : 0));
  return Math.hypot(ax + t * dx, ay + t * dy);
}

/** the closest route point (≤ lim km) to one station point */
function nearest(co: LatLng[], pt: LatLng, lim: number, best: { d: number; i: number } | null) {
  for (let i = 1; i < co.length; i++) {
    const a = co[i - 1];
    if (Math.abs(a[0] - pt[0]) > 0.03 || Math.abs(a[1] - pt[1]) > 0.04) continue;
    const d = segDist(pt, a, co[i]);
    if (d < lim && (!best || d < best.d)) best = { d, i };
  }
  return best;
}

/** toll stations the route passes (≤ 50 m, ≤ 80 m for main-line barriers), in driving order → priced pairs */
export function frExact(R: Route, F: FrTolls): FrSeg[] {
  const co = R.co,
    bx = bounds(co);
  const hits: { s: number; i: number }[] = [];
  F.st.forEach((s, si) => {
    const lim = s[2] ? 0.08 : 0.05;
    let best: { d: number; i: number } | null = null;
    for (const pt of s[1]) {
      if (
        pt[0] < bx.la0 - 0.02 ||
        pt[0] > bx.la1 + 0.02 ||
        pt[1] < bx.lo0 - 0.03 ||
        pt[1] > bx.lo1 + 0.03
      )
        continue;
      best = nearest(co, pt, lim, best);
    }
    if (best) hits.push({ s: si, i: best.i });
  });
  hits.sort((x, y) => x.i - y.i);
  const seq = hits.filter((h, k) => k === 0 || hits[k - 1].s !== h.s);
  const segs: FrSeg[] = [];
  seq.forEach((h, k) => {
    const o = F.open.get(h.s);
    if (o) segs.push({ a: h.i, b: h.i, f: F.st[h.s][0], t: '', c: o });
    const n = seq[k + 1],
      pr = n && F.pair.get(h.s + '|' + n.s);
    if (pr) segs.push({ a: h.i, b: n.i, f: F.st[h.s][0], t: F.st[n.s][0], c: pr });
  });
  return segs;
}
