/* ⚖️ The route choice: many different roads are asked for, each gets its real price (tolls, diesel, driver time, wear)
   and the best one for the chosen mode wins. TomTom's fastest road alone may be 100+ km longer to save a few minutes. */
import { avoided, type CalcIn, crosses, endCC, get, type Note, plan, route1, worth } from './calc';
import { detour } from './detour';
import { nearIdx } from './geo';
import { mapyRoute } from './mapy';
import { type Detour, type Item, type Plan, type Route, type RouteFn } from './model';
import { netOf, totals } from './plan';
import { price } from './prices';

/** one road to choose from, with the detours that pay off */
export interface Option {
  route: Route;
  avoid: Record<string, boolean>;
  det: Record<string, Detour>;
  km: number;
  min: number;
  /** tolls + diesel, € */
  eur: number;
  toll: number;
  worth: number;
}
export interface Choice {
  best: Option;
  note: Note;
  /** different roads, the best first */
  options: Option[];
  /** some of the roads did not load: the choice may be better on a second try */
  partial: boolean;
}

const ALTS_TOLL = 3;
/** TomTom needs long to look for toll-free alternatives */
const ALTS_FREE = 2;
const MAX_OPTIONS = 5;
/** a toll below this is not worth a detour */
const MIN_TOLL = 5;
/** a detour is taken only when it saves at least this much after time and wear */
const MIN_GAIN = 5;
const MAX_DETOURS = 4;
const FREE_EUR = 0.05;
/** the drivers' navigation drives the Mapy.com road, so it wins unless another one is better by more than this, € */
const MAPY_EDGE = 10;

/** Spanish stretches that are free now (price 0) are dropped */
const dropFree = (x: CalcIn, R: Route): Route => {
  const p = plan(x, R);
  return {
    ...R,
    items: R.items.filter((i) => !(i.kind === 'km' && i.cc === 'ES' && price(p, i) < FREE_EUR)),
  };
};

function option(p: Plan): Option {
  const t = totals(p),
    km = p.route.km + t.dKm,
    min = p.route.min + t.dMin,
    eur = t.tot + t.fuel;
  return {
    route: p.route,
    avoid: p.avoid,
    det: p.det as Record<string, Detour>,
    km,
    min,
    eur,
    toll: t.tot,
    worth: worth(eur, min, km),
  };
}

/** all the roads: the fastest, the balanced and the short one, with and without tolls, and TomTom's alternatives */
async function pool(x: CalcIn, fn: RouteFn, light: boolean) {
  const locs: [number, number][] = [x.from, ...(x.via ? [x.via] : []), x.to].map((p) => [
    p.g[1],
    p.g[0],
  ]);
  let failed = 0;
  const own = x.mapy?.(locs.map((p) => [p[1], p[0]])).catch(() => {
    failed++;
    return null;
  });
  const more = (rt: 'fast' | 'short' | 'eco', noToll: boolean, alts = 0) =>
    route1(x, fn, locs, rt, noToll, alts).catch((): Route[] => {
      failed++;
      return [];
    });
  const [paid, free, ...rest] = await Promise.all([
    get(x, fn, locs, 'fast', false),
    get(x, fn, locs, 'fast', true).catch(() => null),
    more('eco', false),
    more('eco', true),
    ...(light
      ? []
      : [
          more('short', true),
          more('fast', false, ALTS_TOLL),
          more('fast', true, ALTS_FREE),
          ...(x.mode === 'short' ? [more('short', false)] : []),
        ]),
  ]);
  const NC = avoided(x),
    ends = endCC(paid, x.via);
  const base = [paid, ...(free ? [free] : [])],
    clean = base.filter((R) => !R.avoidFail);
  const all = [
    ...(clean.length ? clean : base),
    ...rest.flat().filter((R) => !crosses(R, NC, ends)),
  ];
  const routes = all.map((R) => dropFree(x, R)),
    road = await own;
  /* its countries are only estimated, so it cannot promise to keep out of one */
  if (road && !NC.size) routes.push(mapyRoute(road, routes));
  return { routes, partial: failed > 0 };
}

/** the paid stretches of a road whose detour pays off after diesel, time and wear */
async function polish(x: CalcIn, R: Route, fn: RouteFn): Promise<Option> {
  const p = plan(x, R),
    via = x.via ? nearIdx(R.co, x.via.g) : -1;
  const items = R.items
    .filter((it) => price(p, it) >= MIN_TOLL)
    .sort((a, b) => price(p, b) - price(p, a))
    .slice(0, MAX_DETOURS);
  const found = await Promise.all(
    items.map(async (it) => ({ it, d: await detour(p, it, fn).catch(() => null) })),
  );
  const good = found
    .filter((f): f is { it: Item; d: Detour } => !!f.d)
    .map((f) => ({ ...f, gain: netOf(p, f.it, f.d) - worth(0, f.d.dMin, f.d.dKm) }))
    .filter((f) => f.gain >= MIN_GAIN && !(via > f.d.i0 && via < f.d.i1))
    .sort((a, b) => b.gain - a.gain);
  const taken: Detour[] = [];
  for (const { it, d } of good) {
    if (taken.some((o) => d.i0 < o.i1 && o.i0 < d.i1)) continue;
    taken.push(d);
    p.avoid[it.id] = true;
    p.det[it.id] = d;
  }
  return option(p);
}

/** the same road twice (asked for in different ways) */
const same = (a: Option, b: Option) =>
  Math.abs(a.km - b.km) < Math.max(3, a.km * 0.01) &&
  Math.abs(a.min - b.min) < Math.max(3, a.min * 0.01) &&
  Math.abs(a.eur - b.eur) < 3;

const least = (o: Option[], v: (x: Option) => number) => o.reduce((a, b) => (v(b) < v(a) ? b : a));
/** what each mode looks at */
export const BY = {
  auto: (o: Option) => o.worth,
  fast: (o: Option) => o.min,
  cheap: (o: Option) => o.eur,
  short: (o: Option) => o.km,
};

/** the best first, then the winners of the other modes, then the next best */
function shortlist(all: Option[], best: Option): Option[] {
  const out = [best, ...all.filter((o) => o.route.mapy && o !== best)];
  const add = (o: Option) => {
    if (out.length < MAX_OPTIONS && !out.some((y) => same(o, y))) out.push(o);
  };
  for (const v of Object.values(BY)) add(least(all, v));
  for (const o of all.slice().sort((a, b) => a.worth - b.worth)) add(o);
  return out;
}

/** «auto»: the best road with tolls against the best one without */
function autoNote(all: Option[], best: Option): Note {
  const paid = all.filter((o) => o.toll >= FREE_EUR),
    free = all.filter((o) => o.toll < FREE_EUR);
  if (!free.length) return { k: 'pl.note.noFree' };
  if (!paid.length) return { k: 'pl.note.autoNoToll' };
  const A = best.toll < FREE_EUR ? least(paid, BY.auto) : best,
    B = best.toll < FREE_EUR ? best : least(free, BY.auto);
  const p = {
    save: A.eur - B.eur,
    more: Math.max(0, B.min - A.min),
    a: A.eur,
    am: A.min,
    b: B.eur,
    bm: B.min,
  };
  if (B === best)
    return { k: p.save > 0 && B.min > A.min ? 'pl.note.autoFree' : 'pl.note.autoFreeBest', p };
  return { k: p.save > 0 ? 'pl.note.autoToll' : 'pl.note.autoTollSame', p };
}

/** `light` = fewer requests, no detours (km and price of a load) */
export async function calcRoute(x: CalcIn, fn: RouteFn, light = false): Promise<Choice> {
  const { routes, partial } = await pool(x, fn, light);
  let all = routes.map((R) => option(plan(x, R)));
  if (x.mode === 'auto' && !light && !avoided(x).size) {
    /* the best paid road may win with a detour around one dear stretch; asked only when that is possible at all */
    const paid = all.filter((o) => o.toll >= MIN_TOLL && !o.route.mapy),
      dear = paid.length ? least(paid, BY.auto) : null;
    if (dear && dear.worth - dear.toll < least(all, BY.auto).worth - MIN_GAIN)
      all = [...all, await polish(x, dear.route, fn)];
  }
  const top = least(all, BY[x.mode]),
    mapy = all.find((o) => o.route.mapy);
  const best =
    x.mode === 'auto' && mapy && top.toll < FREE_EUR && mapy.worth - top.worth <= MAPY_EDGE
      ? mapy
      : top;
  return {
    best,
    note: x.mode === 'auto' ? autoNote(all, best) : { k: 'pl.note.' + x.mode },
    options: shortlist(all, best),
    partial,
  };
}
