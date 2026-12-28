/* 🗺 A toll-free road from Mapy.com among TomTom's roads. Mapy.com gives only the line, km and time, so the countries
   (diesel prices) and any paid stretch it still shares come from the TomTom roads between the same places. */
import { distanceKm as hav, type LatLng } from '../km';
import { type CountrySpan, type Item, type Route } from './model';

/** what Mapy.com answers */
export interface MapyRoad {
  co: LatLng[];
  km: number;
  min: number;
}

const CELL = 0.002;
/** the same road in two maps: their lines lie this close */
const NEAR_KM = 0.03;
/** shorter shared pieces are crossings and slip roads */
const MIN_SHARED_KM = 3;
/** a hole in a shared stretch that is still the same stretch */
const GAP_KM = 1;
const CC_STEP_KM = 5;

const cell = (g: LatLng, dy = 0, dx = 0) =>
  Math.round(g[0] / CELL) + dy + ':' + (Math.round(g[1] / CELL) + dx);

/** the country of each point: that of the nearest point of a TomTom road */
function spans(co: LatLng[], cum: number[], refs: Route[]): CountrySpan[] {
  const every = (R: Route, c: CountrySpan) => {
    let last = -CC_STEP_KM;
    return R.co.slice(c.a, c.b + 1).flatMap((g, i) => {
      if (R.cum[c.a + i] - last < CC_STEP_KM) return [];
      last = R.cum[c.a + i];
      return [{ g, cc: c.cc }];
    });
  };
  /* toll-free roads first: they run where this one does, a motorway across the border does not */
  const free = refs.filter((R) => !R.items.length);
  const known = (free.length ? free : refs).flatMap((R) => R.countries.flatMap((c) => every(R, c)));
  if (!known.length) return [];
  const at = (g: LatLng) =>
    known.reduce((m, k) => (hav(k.g, g) < hav(m.g, g) ? k : m), known[0]).cc;
  const out: CountrySpan[] = [];
  let last = -CC_STEP_KM,
    cc = '';
  co.forEach((g, i) => {
    if (cum[i] - last >= CC_STEP_KM) [cc, last] = [at(g), cum[i]];
    const l = out[out.length - 1];
    if (l?.cc === cc) l.b = i;
    else out.push({ cc, a: i, b: i });
  });
  return out;
}

/** which points of the road lie on a paid stretch */
function onItem(co: LatLng[], R: Route, it: Item): boolean[] {
  const grid = new Map<string, LatLng[]>();
  for (let i = it.a; i <= it.b; i++) {
    const k = cell(R.co[i]);
    grid.set(k, [...(grid.get(k) ?? []), R.co[i]]);
  }
  const by = [-1, 0, 1];
  return co.map((g) =>
    by.some((dy) =>
      by.some((dx) => (grid.get(cell(g, dy, dx)) ?? []).some((q) => hav(q, g) < NEAR_KM)),
    ),
  );
}

/** the longest piece shared with a paid stretch */
function shared(on: boolean[], cum: number[]): { a: number; b: number } | null {
  let best: { a: number; b: number } | null = null,
    cur: { a: number; b: number } | null = null;
  on.forEach((yes, i) => {
    if (!yes) return;
    if (cur && cum[i] - cum[cur.b] <= GAP_KM) cur.b = i;
    else cur = { a: i, b: i };
    if (!best || cum[cur.b] - cum[cur.a] > cum[best.b] - cum[best.a]) best = cur;
  });
  const b = best as { a: number; b: number } | null;
  return b && cum[b.b] - cum[b.a] >= MIN_SHARED_KM ? { ...b } : null;
}

function paid(co: LatLng[], cum: number[], refs: Route[]): Item[] {
  const out: Item[] = [];
  for (const R of refs)
    for (const it of R.items) {
      const s = shared(onItem(co, R, it), cum);
      if (!s || out.some((o) => (it.kind === 'km' ? o.a <= s.b && s.a <= o.b : o.id === it.id)))
        continue;
      const id = it.kind === 'km' ? 'k_' + it.cc + '_' + s.a : it.id;
      out.push({ ...it, ...s, id, km: cum[s.b] - cum[s.a] });
    }
  return out.sort((a, b) => a.a - b.a);
}

export function mapyRoute(m: MapyRoad, refs: Route[]): Route {
  const raw = [0];
  for (let i = 1; i < m.co.length; i++) raw.push(raw[i - 1] + hav(m.co[i - 1], m.co[i]));
  const all = raw[raw.length - 1] || 1,
    cum = raw.map((v) => (v * m.km) / all);
  return {
    co: m.co,
    cum,
    t: cum.map((v) => (v / (m.km || 1)) * m.min * 60),
    km: m.km,
    min: m.min,
    items: paid(m.co, cum, refs),
    countries: spans(m.co, cum, refs),
    frx: null,
    xwp: null,
    mapy: true,
  };
}
