/* 📍 Google Maps links for a planned route: the route cut into normal parts and toll-free detour parts. */
import { distanceKm as hav, type LatLng } from '../km';
import { type Detour, type Item, type Place, type Plan } from './model';
import { avList } from './plan';
import { nearIdx } from './geo';

export const c5 = (p: LatLng) => p[0].toFixed(5) + ',' + p[1].toFixed(5);
export function gmUrl(a: LatLng, b: LatLng, wp: LatLng[]): string {
  return (
    'https://www.google.com/maps/dir/?api=1&origin=' +
    c5(a) +
    '&destination=' +
    c5(b) +
    (wp.length ? '&waypoints=' + encodeURIComponent(wp.map(c5).join('|')) : '') +
    '&travelmode=driving'
  );
}
/** a part with Google's own «avoid» option (t = tolls) */
export const gmAvoidUrl = (a: LatLng, b: LatLng, wp: LatLng[], flg: string) =>
  'https://www.google.com/maps?saddr=' +
  c5(a) +
  '&daddr=' +
  wp.concat([b]).map(c5).join('+to:') +
  '&dirflg=' +
  flg;

/** the point of a gap farthest from the straight line between its ends (where Google would cut across) */
function corner(co: LatLng[], ia: number, ib: number, at: (i: number) => number): number {
  const A = co[ia],
    B = co[ib],
    kx = Math.cos((A[0] * Math.PI) / 180) * 111,
    ky = 111;
  const bx = (B[1] - A[1]) * kx,
    by = (B[0] - A[0]) * ky,
    bl = Math.max(1e-6, Math.hypot(bx, by));
  let bi = -1,
    bd = 25;
  for (let j = ia + 1; j < ib; j++) {
    const px = (co[j][1] - A[1]) * kx,
      py = (co[j][0] - A[0]) * ky,
      dd = Math.abs(px * by - py * bx) / bl;
    if (dd > bd && at(j) - at(ia) > 40 && at(ib) - at(j) > 40) {
      bd = dd;
      bi = j;
    }
  }
  if (bi >= 0) return bi;
  const mid = at(ia) + (at(ib) - at(ia)) / 2;
  for (let j = ia; j <= ib; j++) if (at(j) >= mid) return j;
  return ia;
}

/** Google builds its OWN fastest road between points, so the longest gaps (≥ 120 km) get route points; ≤ 3 on a phone */
export function fillWps(co: LatLng[], i0: number, i1: number, wp: LatLng[], max = 3): LatLng[] {
  if (i1 - i0 < 2) return wp.slice(0, max);
  const cum = [0];
  for (let i = i0 + 1; i <= i1; i++) cum.push(cum[cum.length - 1] + hav(co[i - 1], co[i]));
  const at = (ix: number) => cum[Math.max(0, Math.min(cum.length - 1, ix - i0))];
  const out = wp.map((p) => ({ p, i: nearIdx(co, p) }));
  while (out.length < max) {
    const cuts = [i0, ...out.map((o) => o.i).sort((x, y) => x - y), i1];
    let gi = -1,
      gl = 0;
    for (let k = 0; k + 1 < cuts.length; k++) {
      const L = at(cuts[k + 1]) - at(cuts[k]);
      if (L > gl) [gl, gi] = [L, k];
    }
    if (gi < 0 || gl < 120) break;
    const bi = corner(co, cuts[gi], cuts[gi + 1], at);
    out.push({ p: co[bi], i: bi });
  }
  return out.sort((x, y) => x.i - y.i).map((o) => o.p);
}

export interface Ends {
  from: Place;
  to: Place;
  via: Place | null;
}
/** the user's via point and the points that keep Google out of a country, in route order */
export function wps(p: Plan, e: Ends): LatLng[] {
  const R = p.route;
  return [...(e.via ? [e.via.g] : []), ...(R.xwp ?? [])].sort(
    (a, b) => nearIdx(R.co, a) - nearIdx(R.co, b),
  );
}

export type GmKind = 'one' | 'n' | 'a';
/** a link: what it is (normal / avoiding tolls), the stretch it avoids, its part number */
export interface GmLink {
  k: GmKind;
  u: string;
  n: number;
  it?: Item;
  vig?: boolean;
  last?: boolean;
}
/** the route in parts: to the border on normal roads, from the border without tolls, and so on */
export function gmLinks(p: Plan, e: Ends): GmLink[] {
  const R = p.route,
    co = R.co,
    av = avList(p);
  if (!av.length)
    return [
      { k: 'one', n: 0, u: gmUrl(e.from.g, e.to.g, fillWps(co, 0, co.length - 1, wps(p, e))) },
    ];
  const viaPos = e.via ? nearIdx(co, e.via.g) : -1,
    out: GmLink[] = [];
  let cur = e.from.g,
    curIdx = 0,
    part = 1,
    end = false;
  for (const it of av) {
    if (end) break;
    const d = p.det[it.id] as Detour,
      vig = it.kind === 'vig' && !!d.bIn;
    const A = vig && d.bIn ? d.bIn : co[d.i0];
    const B = vig
      ? d.toEnd
        ? e.to.g
        : (d.bOut ?? co[d.i1])
      : d.i1 >= co.length - 1
        ? e.to.g
        : co[d.i1];
    const wp = viaPos > curIdx && viaPos < d.i0 && e.via ? [e.via.g] : [];
    out.push({ k: 'n', n: part++, it, vig, u: gmUrl(cur, A, fillWps(co, curIdx, d.i0, wp)) });
    const last = B === e.to.g;
    out.push({ k: 'a', n: part++, it, vig, last, u: gmAvoidUrl(A, B, [], 't') });
    cur = B;
    curIdx = d.i1;
    if (last) end = true;
  }
  if (!end) {
    const wp2 = viaPos > curIdx && e.via ? [e.via.g] : [];
    out.push({
      k: 'n',
      n: part,
      last: true,
      u: gmUrl(cur, e.to.g, fillWps(co, curIdx, co.length - 1, wp2)),
    });
  }
  return out;
}

/** points of a detour nearest to a place */
function closest(pts: LatLng[], g: LatLng): number {
  let m = 1e9,
    a = 0;
  pts.forEach((q, k) => {
    const x = hav(q, g);
    if (x < m) [m, a] = [x, k];
  });
  return a;
}
/** whole road in one link: the border points + 2 points on each toll-free stretch (≤ 9 points) */
export function gmWholeUrl(p: Plan, e: Ends): string {
  const R = p.route,
    wp: LatLng[] = [];
  const viaPos = e.via ? nearIdx(R.co, e.via.g) : -1;
  let viaDone = !e.via;
  for (const it of avList(p)) {
    const d = p.det[it.id] as Detour,
      pts = d.pts;
    if (!viaDone && e.via && viaPos < d.i0) {
      wp.push(e.via.g);
      viaDone = true;
    }
    const a = d.bIn ? closest(pts, d.bIn) : 0,
      b = d.bOut ? closest(pts, d.bOut) : pts.length - 1;
    if (d.bIn) wp.push(d.bIn);
    if (b - a > 6)
      wp.push(pts[a + Math.round((b - a) / 3)], pts[a + Math.round(((b - a) * 2) / 3)]);
    if (d.bOut && !d.toEnd) wp.push(d.bOut);
  }
  if (!viaDone && e.via) wp.push(e.via.g);
  wp.push(...(R.xwp ?? []));
  wp.sort((x, y) => nearIdx(R.co, x) - nearIdx(R.co, y));
  return gmUrl(e.from.g, e.to.g, wp.slice(0, 9));
}
