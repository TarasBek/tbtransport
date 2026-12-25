/* 🔀 A detour without toll roads around one paid stretch (TomTom), exactly as the old planner looks for it. */
import { distanceKm as hav, type LatLng } from '../km';
import { type Detour, type Item, type Plan, type RouteFn, type TtFeature, isDet } from './model';
import { VIG0 } from './tariffs';
import { back, dens, fwd, inAny, inRect, lineOf, thin, type Rect } from './geo';

/** TomTom found no way round (code like the other TomTom errors) */
export class PlannerError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}
interface Found {
  i0: number;
  i1: number;
  f: TtFeature;
  full: LatLng[];
  toEnd: boolean;
}

/** a vignette country: from ~10 km before its first border to ~10 km after its last */
async function vigDetour(p: Plan, it: Item, route: RouteFn): Promise<Found> {
  const R = p.route,
    n = R.co.length,
    cs = R.countries.filter((c) => c.cc === it.cc);
  let i0 = it.a,
    i1 = it.b,
    toEnd = false;
  if (cs.length) {
    const ca = Math.min(...cs.map((c) => c.a)),
      cb = Math.max(...cs.map((c) => c.b));
    i0 = back(R.cum, ca, 10);
    if (cb >= n - 1) {
      toEnd = true;
      i1 = cb;
    } else i1 = fwd(R.cum, cb, 10);
  }
  if (i1 >= n - 1) toEnd = true;
  const P = R.co[i0],
    Q = R.co[i1];
  const fs = await route({
    locations: [
      [P[1], P[0]],
      [Q[1], Q[0]],
    ],
    avoid: ['tollRoads'],
    routeType: 'fast',
    response_detail: 'full',
    sectionType: ['country'],
  });
  const f = fs[0];
  if (!f?.properties?.summary || !f.geometry) throw new PlannerError('no_route');
  return { i0, i1, f, full: lineOf(f), toEnd };
}

/** a paid tunnel: boxes around the tunnel itself (TomTom gives its exact ends) and points inside it */
async function tunnelBoxes(p: Plan, it: Item, route: RouteFn, inBx: (g: LatLng) => boolean) {
  const R = p.route,
    tb: Rect[] = [];
  let tin: LatLng[] = [];
  /* asked from ~3 km outside: right at a portal TomTom may snap to the pass road next to it (Bosruck → B138) */
  const A0 = R.co[back(R.cum, it.a, 3)],
    B0 = R.co[fwd(R.cum, it.b, 3)];
  const tf = (
    await route({
      locations: [
        [A0[1], A0[0]],
        [B0[1], B0[0]],
      ],
      routeType: 'fast',
      response_detail: 'full',
      sectionType: ['tunnel'],
    })
  )[0];
  if (!tf?.geometry) return { tb, tin };
  const tg = lineOf(tf);
  for (const x of tf.properties.sections?.['tunnel'] ?? []) {
    const line = tg.slice(x.startPointIndex, Math.min(x.endPointIndex + 1, tg.length));
    let km = 0;
    for (let k = 1; k < line.length; k++) km += hav(line[k - 1], line[k]);
    if (km < 0.8 || tb.length >= 9 || !line.some(inBx)) continue;
    const r: Rect = [90, 180, -90, -180];
    for (const g of line)
      [r[0], r[1], r[2], r[3]] = [
        Math.min(r[0], g[0]),
        Math.min(r[1], g[1]),
        Math.max(r[2], g[0]),
        Math.max(r[3], g[1]),
      ];
    tb.push([r[0] - 0.002, r[1] - 0.002, r[2] + 0.002, r[3] + 0.002]);
    const d = dens(line, 0.05),
      cut = Math.min(8, Math.floor(d.length / 4));
    tin = tin.concat(d.slice(cut, d.length - cut));
  }
  return { tb, tin };
}

/** box around the stretch, padded */
function boxOf(co: LatLng[]): Rect {
  const bx: Rect = [90, 180, -90, -180];
  for (const g of co)
    [bx[0], bx[1], bx[2], bx[3]] = [
      Math.min(bx[0], g[0]),
      Math.min(bx[1], g[1]),
      Math.max(bx[2], g[0]),
      Math.max(bx[3], g[1]),
    ];
  const pad = 0.004;
  return [bx[0] - pad, bx[1] - pad, bx[2] + pad, bx[3] + pad];
}

interface Check {
  tb: Rect[];
  tin: LatLng[];
  bx: Rect;
  big: boolean;
  segKm: number;
}
/** does the detour still use the paid stretch? */
function stillPaid(c: Check, f: TtFeature, gg: LatLng[]): boolean {
  if (c.tb.length) {
    if (!c.tin.length) return gg.some((g) => inAny(g, c.tb));
    /* drives INSIDE the tunnel (≥ 0.5 km along it); passing the portal or crossing over it is fine */
    let n2 = 0;
    for (const g of dens(gg, 0.05)) if (inAny(g, c.tb) && c.tin.some((t) => hav(g, t) < 0.07)) n2++;
    return n2 * 0.05 > 0.5;
  }
  let t = 0;
  for (const x of f.properties.sections?.['tollRoad'] ?? [])
    for (let k = x.startPointIndex + 1; k <= x.endPointIndex && k < gg.length; k++)
      if (c.big || inRect(gg[k], c.bx)) t += hav(gg[k - 1], gg[k]);
  return t > (c.big ? Math.max(3, c.segKm * 0.25) : 1);
}

interface Best {
  i0: number;
  i1: number;
  f: TtFeature;
  full: LatLng[];
  still: boolean;
}
/** one margin: tunnel box first (keeps the vignette roads), then no toll roads at all */
async function tryMargin(
  p: Plan,
  it: Item,
  route: RouteFn,
  c: Check,
  j: [number, number],
  best: Best | null,
  avoidAll: boolean,
) {
  const R = p.route,
    A = R.co[j[0]],
    B = R.co[j[1]];
  const base = {
    locations: [
      [A[1], A[0]],
      [B[1], B[0]],
    ] as [number, number][],
    routeType: 'fast' as const,
    response_detail: 'full' as const,
    sectionType: ['country', 'tollRoad'],
  };
  const tries = [
    ...(c.tb.length
      ? [{ ...base, avoidAreas: c.tb, ...(avoidAll ? { avoid: ['tollRoads'] } : {}) }]
      : []),
    { ...base, avoid: ['tollRoads'] },
  ];
  let err: unknown = null;
  for (const q of tries) {
    const ff = (await route(q).catch((e: unknown) => ((err = e), [])))[0];
    if (!ff?.properties?.summary || !ff.geometry) continue;
    const gg = lineOf(ff),
      still = stillPaid(c, ff, gg);
    if (!best || best.still || !still) best = { i0: j[0], i1: j[1], f: ff, full: gg, still };
    if (!still) break;
  }
  return { best, err };
}

/** a stretch between motorway exits: stay out of its box and move start/end further out (2 → 8 → 20 → 45 km) */
async function segDetour(p: Plan, it: Item, route: RouteFn): Promise<Found> {
  const R = p.route,
    bx = boxOf(R.co.slice(it.a, it.b + 1));
  const big = bx[2] - bx[0] > 1.2 || bx[3] - bx[1] > 1.6;
  const inBx = (g: LatLng) => inRect(g, bx);
  const vigAv = !!p.avoid['v_' + it.cc] && isDet(p.det['v_' + it.cc]);
  const isTun = it.kind === 'sp' && !!it.sp && TUNNELS.has(it.sp.id);
  const t = isTun
    ? await tunnelBoxes(p, it, route, inBx).catch(() => ({ tb: [] as Rect[], tin: [] as LatLng[] }))
    : { tb: [], tin: [] };
  const c: Check = { ...t, bx, big, segKm: R.cum[it.b] - R.cum[it.a] };
  let best: Best | null = null,
    lastErr: unknown = null;
  for (const m of [2, 8, 20, 45]) {
    const j: [number, number] = [back(R.cum, it.a, m), fwd(R.cum, it.b, m)];
    if (best && best.i0 === j[0] && best.i1 === j[1]) break;
    const r = await tryMargin(p, it, route, c, j, best, vigAv || !VIG0[it.cc]);
    best = r.best;
    lastErr = r.err ?? lastErr;
    if (best && !best.still) break;
  }
  if (!best && lastErr) throw lastErr;
  if (!best || best.still) throw new PlannerError('no_route');
  return {
    i0: best.i0,
    i1: best.i1,
    f: best.f,
    full: best.full,
    toEnd: best.i1 >= R.co.length - 1,
  };
}
/** the special stretches that are tunnels (by their id in the tariffs) */
const TUNNELS = new Set([
  'a10',
  'a9b',
  'a9g',
  'a11',
  's16',
  'mb',
  'fr',
  'gsb',
  'lfk',
  'kil',
  'hrt',
  'wrn',
  'dpt',
  'lmt',
  'uck',
  'klm',
  'soz',
  'vlv',
  'cdi',
  'env',
]);

/** for a vignette country: points just inside the border (Google keeps to them) and the border crossings */
function anchors(it: Item, f: TtFeature, full: LatLng[], toEnd: boolean) {
  const anch: { g: LatLng; f: number }[] = [];
  const dc = (f.properties.sections?.['country'] ?? []).filter((c) => c.countryCodeISO2 === it.cc);
  if (it.kind !== 'vig' || !dc.length) return { anch, bIn: null, bOut: null };
  const A = dc[0].startPointIndex,
    B = dc[dc.length - 1].endPointIndex;
  let acc = 0,
    k = A + 1;
  for (; k < full.length && acc < 1.5; k++) acc += hav(full[k - 1], full[k]);
  anch.push({ g: full[Math.min(k, full.length - 1)], f: k / full.length });
  if (!toEnd) {
    acc = 0;
    for (k = B - 1; k > 0 && acc < 1.5; k--) acc += hav(full[k], full[k + 1]);
    anch.push({ g: full[Math.max(k, 0)], f: k / full.length });
  }
  return {
    anch,
    bIn: full[Math.max(0, A)],
    bOut: toEnd ? null : full[Math.min(full.length - 1, B)],
  };
}

export async function detour(p: Plan, it: Item, route: RouteFn): Promise<Detour> {
  const R = p.route;
  const r = it.kind === 'vig' ? await vigDetour(p, it, route) : await segDetour(p, it, route);
  const s = r.f.properties.summary,
    km = s.lengthInMeters / 1000,
    min = s.travelTimeInSeconds / 60;
  const origKm = R.cum[r.i1] - R.cum[r.i0],
    origMin = (R.t[r.i1] - R.t[r.i0]) / 60;
  const a = anchors(it, r.f, r.full, r.toEnd);
  return {
    ok: true,
    v: 2,
    i0: r.i0,
    i1: r.i1,
    km,
    min,
    dKm: km - origKm,
    dMin: min - origMin,
    pts: thin(r.full, 800),
    toEnd: r.toEnd,
    ...a,
  };
}
/** a detour from before the fix (v < 2) is looked for again */
export const detFresh = (p: Plan, it: Item) => {
  const d = p.det[it.id];
  return isDet(d) && (it.kind === 'vig' || d.v === 2);
};
