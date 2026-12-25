/* 🔎 A TomTom route → points, km and time per point, countries and the paid stretches on it (as the old planner). */
import { distanceKm as hav, type LatLng } from '../km';
import {
  type CountrySpan,
  type Item,
  type PlCfg,
  type Route,
  type TtFeature,
  type TtSection,
} from './model';
import { FF, SP0, VIG0, type Box } from './tariffs';
import { kmRate } from './prices';

const inBox = (p: LatLng, b: Box) => p[0] >= b[0] && p[0] <= b[1] && p[1] >= b[2] && p[1] <= b[3];

function times(co: LatLng[], cum: number[], f: TtFeature): number[] {
  const prog = (f.properties.progress ?? []).map((p) => [p.pointIndex, p.travelTimeInSeconds]);
  if (!prog.length) return cum.map((c) => (c / 80) * 3600);
  let k = 0;
  return co.map((_, i) => {
    while (k < prog.length - 1 && prog[k + 1][0] < i) k++;
    const a = prog[k],
      b = prog[Math.min(k + 1, prog.length - 1)];
    return b[0] === a[0] ? a[1] : a[1] + ((b[1] - a[1]) * (i - a[0])) / (b[0] - a[0]);
  });
}

function vignettes(sec: TtSection[], cum: number[]): Item[] {
  /* only real vignette countries: TomTom sometimes tags a few metres past a border as vignette */
  const vgs = sec.filter((v) => VIG0[v.countryCodeISO2 ?? '']);
  const by = new Map<string, { a: number; b: number; km: number }>();
  for (const v of vgs) {
    const cc = v.countryCodeISO2 ?? '',
      km = cum[v.endPointIndex] - cum[v.startPointIndex],
      r = by.get(cc);
    if (!r) by.set(cc, { a: v.startPointIndex, b: v.endPointIndex, km });
    else
      by.set(cc, {
        a: Math.min(r.a, v.startPointIndex),
        b: Math.max(r.b, v.endPointIndex),
        km: r.km + km,
      });
  }
  return [...by].map(([cc, r]) => ({
    id: 'v_' + cc,
    kind: 'vig',
    cc,
    a: r.a,
    b: r.b,
    km: r.km,
    ff: null,
  }));
}

/** special fixed tolls: only where the route is on a toll road inside the box */
function specials(
  co: LatLng[],
  cum: number[],
  onToll: (i: number) => boolean,
  spIdx: Set<number>,
): Item[] {
  const out: Item[] = [];
  for (const s of SP0) {
    let a = -1,
      b = -1;
    co.forEach((p, i) => {
      if (!inBox(p, s.b)) return;
      if (onToll(i) || (s.cc !== 'AT' && s.cc !== 'ES' && !s.tl) || s.id === 'flb') {
        if (a < 0) a = i;
        b = i;
      }
    });
    if (a < 0 || cum[b] - cum[a] <= 1.5) continue;
    out.push({ id: 's_' + s.id, kind: 'sp', cc: s.cc, a, b, km: cum[b] - cum[a], ff: null, sp: s });
    for (let j = a; j <= b; j++) spIdx.add(j);
  }
  return out;
}

interface Ctx {
  co: LatLng[];
  cum: number[];
  countries: CountrySpan[];
  vg: Set<string>;
  spIdx: Set<number>;
  cfg: PlCfg;
}
const ccAt = (cs: CountrySpan[], i: number) => cs.find((c) => i >= c.a && i <= c.b)?.cc ?? '';

/** toll-road runs per country (outside vignette countries and specials), glued when < 15 km apart */
function runs(tr: [number, number][], x: Ctx): CountrySpan[] {
  const out: CountrySpan[] = [];
  for (const t of tr) {
    let cur: CountrySpan | null = null;
    for (let i = t[0]; i <= t[1]; i++) {
      const cc = ccAt(x.countries, i);
      if (x.vg.has(cc) || x.spIdx.has(i) || !(kmRate(x.cfg, cc) > 0)) cur = null;
      else if (cur && cur.cc === cc && cur.b === i - 1) cur.b = i;
      else out.push((cur = { cc, a: i, b: i }));
    }
  }
  const merged: CountrySpan[] = [];
  for (const r of out) {
    const l = merged[merged.length - 1];
    if (l && l.cc === r.cc && x.cum[r.a] - x.cum[l.b] < 15) l.b = r.b;
    else merged.push({ ...r });
  }
  return merged;
}

function freeFlow(r: CountrySpan, co: LatLng[]): number | null {
  if (r.cc !== 'FR') return null;
  for (let q = r.a; q <= r.b; q += 3) {
    const zi = FF.findIndex((z) => inBox(co[q], z.b));
    if (zi >= 0) return zi;
  }
  return null;
}

function kmItems(tr: [number, number][], x: Ctx): Item[] {
  const out: Item[] = [];
  for (const r of runs(tr, x)) {
    const km = x.cum[r.b] - x.cum[r.a];
    if (km < 2) continue;
    /* a short run glued to a border = the neighbour's toll road continuing (A9 → AP-7 at La Jonquera, free) */
    const cs = x.countries.find((c) => c.cc === r.cc && r.a >= c.a && r.a <= c.b);
    if (cs && km < 8 && (x.cum[r.a] - x.cum[cs.a] < 1 || x.cum[cs.b] - x.cum[r.b] < 1)) continue;
    out.push({
      id: 'k_' + r.cc + '_' + r.a,
      kind: 'km',
      cc: r.cc,
      a: r.a,
      b: r.b,
      km,
      ff: freeFlow(r, x.co),
    });
  }
  return out;
}

export function analyse(f: TtFeature, cfg: PlCfg): Route {
  const co: LatLng[] = f.geometry.coordinates.map((c) => [c[1], c[0]]),
    pr = f.properties,
    sec = pr.sections ?? {};
  const raw = [0];
  for (let i = 1; i < co.length; i++) raw.push(raw[i - 1] + hav(co[i - 1], co[i]));
  const scale = pr.summary.lengthInMeters / 1000 / (raw[raw.length - 1] || 1),
    cum = raw.map((v) => v * scale);
  const countries = (sec['country'] ?? []).map((c) => ({
    cc: c.countryCodeISO2 ?? '',
    a: c.startPointIndex,
    b: c.endPointIndex,
  }));
  const vig = vignettes(sec['tollVignette'] ?? [], cum);
  const tr = (sec['tollRoad'] ?? []).map((t): [number, number] => [
    t.startPointIndex,
    t.endPointIndex,
  ]);
  const onToll = (i: number) => tr.some((t) => i >= t[0] && i <= t[1]);
  const spIdx = new Set<number>();
  const sp = specials(co, cum, onToll, spIdx);
  const x: Ctx = { co, cum, countries, vg: new Set(vig.map((v) => v.cc)), spIdx, cfg };
  const items = [...vig, ...sp, ...kmItems(tr, x)].sort((p, q) => p.a - q.a);
  return {
    co,
    cum,
    t: times(co, cum, f),
    km: pr.summary.lengthInMeters / 1000,
    min: pr.summary.travelTimeInSeconds / 60,
    items,
    countries,
    frx: null,
    xwp: null,
  };
}
