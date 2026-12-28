/* 🧭 Picking the route: fastest / shortest / balanced / cheapest, and keeping out of chosen countries (as the old planner). */
import { distanceKm as hav, type LatLng } from '../km';
import { analyse } from './analyse';
import { PlannerError } from './detour';
import { frExact, type FrTolls } from './frtoll';
import { nearIdx } from './geo';
import { type Place, type Plan, type PlCfg, type Route, type RouteFn } from './model';
import { cost } from './plan';
import { price } from './prices';
import { NOAV } from './tariffs';

export type Mode = 'auto' | 'fast' | 'cheap' | 'short';
export const MODES: Mode[] = ['auto', 'fast', 'cheap', 'short'];
/** € per hour of driver time, for the balanced choice */
const VOT = 40;
/** how many other toll-free routes to compare with the fastest one */
const FREE_ALTS = 3;

export interface CalcIn {
  from: Place;
  to: Place;
  via: Place | null;
  mode: Mode;
  days: string;
  /** countries to keep out of (Switzerland means Liechtenstein too) */
  noCC: Record<string, boolean>;
  cfg: PlCfg;
  now: Date;
  fr: FrTolls | null;
}
/** a note under the summary: translation key + values */
export interface Note {
  k: string;
  p?: Record<string, string | number>;
}

/** start, end and via countries are never «avoided» */
export function endCC(R: Route, via: Place | null): Set<string> {
  const e = new Set<string>(),
    cs = R.countries;
  if (cs.length) e.add(cs[0].cc).add(cs[cs.length - 1].cc);
  if (via) {
    const k = nearIdx(R.co, via.g);
    for (const c of cs) if (k >= c.a && k <= c.b) e.add(c.cc);
  }
  return e;
}
const plan = (x: CalcIn, route: Route): Plan => ({
  route,
  avoid: {},
  det: {},
  cfg: x.cfg,
  days: x.days,
  now: x.now,
});

async function route1(
  x: CalcIn,
  fn: RouteFn,
  locs: [number, number][],
  rt: 'fast' | 'short',
  noToll: boolean,
  alts: number,
): Promise<Route[]> {
  const fs = (
    await fn({
      locations: locs,
      routeType: rt,
      response_detail: 'full',
      sectionType: ['tollRoad', 'tollVignette', 'country'],
      ...(noToll ? { avoid: ['tollRoads'] } : {}),
      ...(alts ? { maxAlternatives: alts } : {}),
    })
  ).filter((f) => f?.geometry?.coordinates && f.properties?.summary);
  if (!fs.length) throw new PlannerError('no_route');
  return fs.map((f) => {
    const R = analyse(f, x.cfg);
    if (x.fr) R.frx = frExact(R, x.fr);
    return R;
  });
}

function score(x: CalcIn, r: Route): number {
  if (x.mode === 'fast') return r.min;
  if (x.mode === 'short') return r.km;
  return cost(plan(x, r)).all + (r.min / 60) * VOT;
}

/** alternatives, and the route forced through each detour point at each place in the list */
function variants(
  x: CalcIn,
  fn: RouteFn,
  locs: [number, number][],
  rt: 'fast' | 'short',
  noToll: boolean,
  pts: LatLng[],
) {
  const tries: Promise<{ r: Route; pt?: LatLng }[]>[] = [
    route1(x, fn, locs, rt, noToll, 3).then(
      (rs) => rs.map((r) => ({ r })),
      () => [],
    ),
  ];
  for (const pt of pts)
    for (let i = 1; i < locs.length; i++) {
      const L = locs.slice();
      L.splice(i, 0, [pt[1], pt[0]]);
      tries.push(
        route1(x, fn, L, rt, noToll, 0).then(
          (rs) => rs.map((r) => ({ r, pt })),
          () => [],
        ),
      );
    }
  return tries;
}

/** the countries to keep out of */
function avoided(x: CalcIn): Set<string> {
  const NC = new Set(Object.keys(x.noCC).filter((k) => x.noCC[k]));
  if (NC.has('CH')) NC.add('LI');
  return NC;
}
const crosses = (R: Route, NC: Set<string>, ends: Set<string>) =>
  R.countries.some((c) => NC.has(c.cc) && !ends.has(c.cc));

/** a route; if it crosses a country to avoid, alternatives and forced detour points are tried */
async function get(
  x: CalcIn,
  fn: RouteFn,
  locs: [number, number][],
  rt: 'fast' | 'short',
  noToll: boolean,
): Promise<Route> {
  const R0 = (await route1(x, fn, locs, rt, noToll, 0))[0];
  const NC = avoided(x),
    ends = endCC(R0, x.via),
    bad = (R: Route) => crosses(R, NC, ends);
  if (!NC.size || !bad(R0)) return R0;
  const pts = [
    ...new Set(
      R0.countries.filter((c) => NC.has(c.cc) && !ends.has(c.cc)).flatMap((c) => NOAV[c.cc] ?? []),
    ),
  ];
  const tries = variants(x, fn, locs, rt, noToll, pts);
  const all = (await Promise.all(tries)).flat().filter((c) => !bad(c.r));
  if (!all.length)
    return {
      ...R0,
      avoidFail: [
        ...new Set(R0.countries.filter((c) => NC.has(c.cc) && !ends.has(c.cc)).map((c) => c.cc)),
      ],
    };
  const best = all.map((c) => ({ c, s: score(x, c.r) })).sort((a, b) => a.s - b.s)[0].c,
    R = best.r;
  /* a waypoint for Google Maps so it also stays out of that country */
  const cand = best.pt ? [best.pt] : pts;
  let bi = -1,
    bd = 1e9;
  R.co.forEach((q, i) =>
    cand.forEach((c) => {
      const d = hav(q, c);
      if (d < bd) [bd, bi] = [d, i];
    }),
  );
  return { ...R, xwp: [bd < 40 && bi >= 0 ? R.co[bi] : R.co[Math.floor(R.co.length / 2)]] };
}

/** the best toll-free route by money + driver time: the fastest one alone can be 100+ km longer to save a few minutes */
async function bestFree(x: CalcIn, fn: RouteFn, locs: [number, number][]): Promise<Route> {
  const none = (): Route[] => [];
  const [R0, ...more] = await Promise.all([
    get(x, fn, locs, 'fast', true),
    route1(x, fn, locs, 'fast', true, FREE_ALTS).catch(none),
    route1(x, fn, locs, 'short', true, 0).catch(none),
  ]);
  const NC = avoided(x),
    ends = endCC(R0, x.via);
  const ok = more.flat().filter((R) => !crosses(R, NC, ends));
  return ok.reduce((a, b) => (score(x, b) < score(x, a) ? b : a), R0);
}

/** «auto»: the toll route against the toll-free one, by money + driver time */
async function compare(
  x: CalcIn,
  fn: RouteFn,
  locs: [number, number][],
): Promise<{ R: Route; note: Note }> {
  const [A, B] = await Promise.all([
    get(x, fn, locs, 'fast', false),
    bestFree(x, fn, locs).catch(() => null),
  ]);
  if (!B) return { R: A, note: { k: 'pl.note.noFree' } };
  const cA = cost(plan(x, A)).all,
    cB = cost(plan(x, B)).all;
  const pickB = cB + (B.min / 60) * VOT < cA + (A.min / 60) * VOT;
  const p = { save: cA - cB, more: Math.max(0, B.min - A.min), a: cA, am: A.min, b: cB, bm: B.min };
  const k = pickB ? 'pl.note.autoFree' : cA - cB > 0 ? 'pl.note.autoToll' : 'pl.note.autoTollSame';
  return { R: pickB ? B : A, note: { k, p } };
}

export async function calcRoute(x: CalcIn, fn: RouteFn): Promise<{ route: Route; note: Note }> {
  const locs: [number, number][] = [
    [x.from.g[1], x.from.g[0]],
    ...(x.via ? [[x.via.g[1], x.via.g[0]] as [number, number]] : []),
    [x.to.g[1], x.to.g[0]],
  ];
  let r: { R: Route; note: Note };
  if (x.mode === 'fast')
    r = { R: await get(x, fn, locs, 'fast', false), note: { k: 'pl.note.fast' } };
  else if (x.mode === 'short')
    r = { R: await get(x, fn, locs, 'short', false), note: { k: 'pl.note.short' } };
  else if (x.mode === 'cheap')
    r = { R: await get(x, fn, locs, 'fast', false), note: { k: 'pl.note.cheap' } };
  else r = await compare(x, fn, locs);
  /* Spanish stretches that are free now (price 0) are dropped */
  const p = plan(x, r.R);
  const items = r.R.items.filter(
    (it) => !(it.kind === 'km' && it.cc === 'ES' && price(p, it) < 0.05),
  );
  return { route: { ...r.R, items }, note: r.note };
}
