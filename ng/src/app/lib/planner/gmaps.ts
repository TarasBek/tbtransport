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
function fillWps(co: LatLng[], i0: number, i1: number, wp: LatLng[], max: number): LatLng[] {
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
function wps(p: Plan, e: Ends): LatLng[] {
  const R = p.route;
  return [...(e.via ? [e.via.g] : []), ...(R.xwp ?? [])].sort(
    (a, b) => nearIdx(R.co, a) - nearIdx(R.co, b),
  );
}

type GmKind = 'one' | 'n' | 'a';
/** one part of the road, for any navigation app (`nav.ts`) */
interface Leg {
  a: LatLng;
  b: LatLng;
  /** points the app must pass: the user's stop, a toll-free detour (Google's own points are in the link) */
  wp: LatLng[];
  /** the user's own stop on this part */
  via: LatLng | null;
}
/** a link: what it is (normal / avoiding tolls), the stretch it avoids, its part number */
export interface GmLink {
  k: GmKind;
  u: string;
  leg: Leg;
  n: number;
  it?: Item;
  vig?: boolean;
  last?: boolean;
}
/** points on a toll-free part, for the apps that cannot avoid tolls themselves */
const FREE_POINTS = 6;
/** points on the planned road for Google (it takes 3 on a phone) */
const GM_POINTS = 3;
/** the detour between its two borders */
function freeStretch(d: Detour): LatLng[] {
  const a = d.bIn ? closest(d.pts, d.bIn) : 0,
    b = d.bOut ? closest(d.pts, d.bOut) : d.pts.length - 1;
  return d.pts.slice(a, b + 1);
}
/** `n` points evenly inside a stretch, without its ends */
function spread(pts: LatLng[], n: number): LatLng[] {
  if (pts.length <= n * 2) return [];
  return Array.from({ length: n }, (_, k) => pts[Math.round(((k + 1) * pts.length) / (n + 1))]);
}
/** the route in parts: to the border on normal roads, from the border without tolls, and so on */
function roadLink(
  p: Plan,
  k: 'one' | 'n',
  n: number,
  [i0, i1]: [number, number],
  leg: Omit<Leg, 'wp'> & { keep: LatLng[] },
): GmLink {
  const { keep, ...l } = leg,
    co = p.route.co,
    wp = fillWps(co, i0, i1, keep, GM_POINTS);
  /* a road without paid stretches: Google must not turn onto a toll road between the points */
  const u = p.route.items.length ? gmUrl(l.a, l.b, wp) : gmAvoidUrl(l.a, l.b, wp, 't');
  /* Mapy.com plans this part itself: forced points on another map's road cost it tens of km of turning round */
  return { k, n, u, leg: { ...l, wp: keep } };
}
export function gmLinks(p: Plan, e: Ends): GmLink[] {
  const R = p.route,
    co = R.co,
    av = avList(p);
  if (!av.length) {
    const leg = { a: e.from.g, b: e.to.g, keep: wps(p, e), via: e.via?.g ?? null };
    return [roadLink(p, 'one', 0, [0, co.length - 1], leg)];
  }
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
    const via = viaPos > curIdx && viaPos < d.i0 && e.via ? e.via.g : null;
    const leg = { a: cur, b: A, keep: via ? [via] : [], via };
    out.push({ ...roadLink(p, 'n', part++, [curIdx, d.i0], leg), it, vig });
    const last = B === e.to.g;
    const free = { a: A, b: B, wp: spread(freeStretch(d), FREE_POINTS), via: null };
    out.push({ k: 'a', n: part++, it, vig, last, leg: free, u: gmAvoidUrl(A, B, [], 't') });
    cur = B;
    curIdx = d.i1;
    if (last) end = true;
  }
  if (!end) {
    const via = viaPos > curIdx && e.via ? e.via.g : null;
    const leg = { a: cur, b: e.to.g, keep: via ? [via] : [], via };
    out.push({ ...roadLink(p, 'n', part, [curIdx, co.length - 1], leg), last: true });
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
/** points for the whole road in one link: the borders + `free` points on each toll-free stretch (≤ `max` points) */
export function wholePoints(p: Plan, e: Ends, free: number, max: number): LatLng[] {
  const R = p.route,
    wp: LatLng[] = [];
  const viaPos = e.via ? nearIdx(R.co, e.via.g) : -1;
  let viaDone = !e.via;
  for (const it of avList(p)) {
    const d = p.det[it.id] as Detour;
    if (!viaDone && e.via && viaPos < d.i0) {
      wp.push(e.via.g);
      viaDone = true;
    }
    if (d.bIn) wp.push(d.bIn);
    wp.push(...spread(freeStretch(d), free));
    if (d.bOut && !d.toEnd) wp.push(d.bOut);
  }
  if (!viaDone && e.via) wp.push(e.via.g);
  wp.push(...(R.xwp ?? []));
  wp.sort((x, y) => nearIdx(R.co, x) - nearIdx(R.co, y));
  return wp.slice(0, max);
}
export const gmWholeUrl = (p: Plan, e: Ends): string =>
  gmUrl(e.from.g, e.to.g, wholePoints(p, e, 2, 9));
