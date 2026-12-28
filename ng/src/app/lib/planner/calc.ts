/* 🧭 Asking for routes, their score, and keeping out of chosen countries (as the old planner). The choice: choose.ts */
import { distanceKm as hav, type LatLng } from '../km';
import { analyse } from './analyse';
import { PlannerError } from './detour';
import { frExact, type FrTolls } from './frtoll';
import { nearIdx } from './geo';
import { type MapyRoad } from './mapy';
import {
  type Place,
  type Plan,
  type PlCfg,
  type Route,
  type RouteFn,
  type RouteKind,
} from './model';
import { cost } from './plan';
import { NOAV } from './tariffs';

export type Mode = 'auto' | 'fast' | 'cheap' | 'short';
export const MODES: Mode[] = ['auto', 'fast', 'cheap', 'short'];
/** € per hour of driver time */
const VOT = 40;
/** € per km for tyres, service and wear: only for the choice, not shown as a cost */
const WEAR = 0.06;
/** money + driver time + wear: what a route really costs the driver */
export const worth = (eur: number, min: number, km: number) => eur + (min / 60) * VOT + km * WEAR;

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
  /** the toll-free road of Mapy.com, when the app has it */
  mapy?: (pts: LatLng[]) => Promise<MapyRoad | null>;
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
export const plan = (x: CalcIn, route: Route): Plan => ({
  route,
  avoid: {},
  det: {},
  cfg: x.cfg,
  days: x.days,
  now: x.now,
});

export async function route1(
  x: CalcIn,
  fn: RouteFn,
  locs: [number, number][],
  rt: RouteKind,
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
  return worth(cost(plan(x, r)).all, r.min, r.km);
}

/** alternatives, and the route forced through each detour point at each place in the list */
function variants(
  x: CalcIn,
  fn: RouteFn,
  locs: [number, number][],
  rt: RouteKind,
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
export function avoided(x: CalcIn): Set<string> {
  const NC = new Set(Object.keys(x.noCC).filter((k) => x.noCC[k]));
  if (NC.has('CH')) NC.add('LI');
  return NC;
}
export const crosses = (R: Route, NC: Set<string>, ends: Set<string>) =>
  R.countries.some((c) => NC.has(c.cc) && !ends.has(c.cc));

/** a route; if it crosses a country to avoid, alternatives and forced detour points are tried */
export async function get(
  x: CalcIn,
  fn: RouteFn,
  locs: [number, number][],
  rt: RouteKind,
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
