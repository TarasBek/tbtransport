/* 💶 Prices of the paid stretches (vignettes, tunnels, distance tolls) – the same rules as the old planner. */
import { type LatLng } from '../km';
import { type Item, type Plan, type PlCfg, type Route } from './model';
import {
  ESOP,
  FROP,
  ITDEF,
  ITOP,
  KM0,
  PLN,
  PLOP,
  VIG0,
  VIG27,
  type Box,
  type Special,
} from './tariffs';

const inBox = (p: LatLng, b: Box) => p[0] >= b[0] && p[0] <= b[1] && p[1] >= b[2] && p[1] <= b[3];

export const y27 = (now: Date) => now >= new Date(2027, 0, 1);
/** Croatia: summer tariff June–September */
export const hrSummer = (now: Date) => now.getMonth() + 1 >= 6 && now.getMonth() + 1 <= 9;
/** 15.06–15.09 (summer prices of some bridges) */
export function summer(now: Date): boolean {
  const x = (now.getMonth() + 1) * 100 + now.getDate();
  return x >= 615 && x <= 915;
}
export const kmRate = (cfg: PlCfg, cc: string) => cfg.km[cc] ?? KM0[cc] ?? 0;
export const frMul = (cfg: PlCfg, cc: string) => (cc === 'FR' && cfg.frcls === 2 ? 1.5 : 1);

export function vigOpts(cfg: PlCfg, cc: string, now: Date): [number, number][] | null {
  const o = (y27(now) && VIG27[cc]) || VIG0[cc];
  return o ? o.map((x, i): [number, number] => [x[0], cfg.vig[cc + '_' + i] ?? x[1]]) : null;
}
/** the cheapest vignette that covers the days (the longest one when none does) */
export function pickVig(
  cfg: PlCfg,
  cc: string,
  days: number,
  now: Date,
): { days: number; price: number } | null {
  const o = vigOpts(cfg, cc, now);
  if (!o) return null;
  let best: [number, number] | null = null;
  for (const x of o) if (x[0] >= days && (!best || x[1] < best[1])) best = x;
  best ??= o[o.length - 1];
  return { days: best[0], price: best[1] };
}
export function spPrice(cfg: PlCfg, s: Special, now: Date): number {
  const p = s.p27 != null && y27(now) ? s.p27 : s.p;
  const season = s.cc === 'HR' ? hrSummer(now) : summer(now);
  return (cfg.sp[s.id] ?? (s.ps && season ? s.ps : p)) * frMul(cfg, s.cc);
}

/** days for the vignettes: as typed, otherwise 9 hours of driving a day */
export function tripDays(p: Plan): number {
  const d = parseFloat(String(p.days).replace(',', '.'));
  if (d > 0) return Math.ceil(d);
  return Math.max(1, Math.ceil(p.route.min / 60 / 9));
}

/** km per region key along one stretch */
function byRegion(
  R: Route,
  it: Item,
  pick: (p: LatLng, d: number) => string,
  skip?: (i: number) => boolean,
) {
  const by: Record<string, number> = {};
  for (let i = it.a + 1; i <= it.b; i++) {
    if (skip?.(i)) continue;
    const k = pick(R.co[i], R.cum[i] - R.cum[i - 1]);
    by[k] = (by[k] ?? 0) + R.cum[i] - R.cum[i - 1];
  }
  return by;
}

/** France: exact APRR/AREA stretches + operator estimate for the rest */
export function frEst(R: Route, it: Item) {
  const ex = (R.frx ?? []).filter((g) => g.b >= it.a - 40 && g.a <= it.b + 40);
  const cov = new Set<number>();
  for (const g of ex) for (let i = Math.max(g.a, it.a); i <= Math.min(g.b, it.b); i++) cov.add(i);
  let est = 0;
  const by = byRegion(
    R,
    it,
    (p, d) => {
      const o = FROP.findIndex((f) => inBox(p, f.b));
      est += d * (o < 0 ? (KM0['FR'] ?? 0.09) : FROP[o].r);
      return o < 0 ? 'pl.fr.other' : 'pl.fr.' + o;
    },
    (i) => cov.has(i) && cov.has(i - 1),
  );
  const estKm = Object.values(by).reduce((s, v) => s + v, 0);
  return { est, by, ex, estKm };
}
export function frPrice(R: Route, it: Item, cfg: PlCfg): number {
  const e = frEst(R, it),
    c = cfg.frcls === 2 ? 1 : 0;
  return e.ex.reduce((s, g) => s + g.c[c], 0) + (e.estKm > 3 ? e.est * frMul(cfg, 'FR') : 0);
}

/** Italy: km × unit rate of the operator (VAT incl.), rounded to 0,10 € */
export function itEst(R: Route, it: Item) {
  let a = 0,
    b = 0;
  const by = byRegion(R, it, (p, d) => {
    const i = ITOP.findIndex((o) => inBox(p, o.x)),
      o = i < 0 ? ITDEF : ITOP[i];
    a += d * o.a;
    b += d * o.b;
    return i < 0 ? 'pl.it.def' : 'pl.it.' + i;
  });
  return { a, b, by };
}
export const itPrice = (R: Route, it: Item, cfg: PlCfg) => {
  const e = itEst(R, it);
  return Math.round((cfg.itcls === 2 ? e.b : e.a) * 10) / 10;
};

/** Poland: only the private motorways are paid for cars */
export function plEst(R: Route, it: Item) {
  const km: Record<number, number> = {};
  for (let i = it.a + 1; i <= it.b; i++) {
    const k = PLOP.findIndex((o) => inBox(R.co[i], o.x));
    if (k >= 0) km[k] = (km[k] ?? 0) + R.cum[i] - R.cum[i - 1];
  }
  let zl = 0;
  const parts = Object.keys(km).map((ks) => {
    const k = Number(ks),
      o = PLOP[k],
      d = km[k];
    const z = o.gate
      ? d >= o.km * 0.6
        ? o.gate * 2
        : o.gate
      : Math.min(o.full ?? 0, ((o.full ?? 0) * d) / o.km);
    zl += z;
    return { n: o.n, km: d, zl: z };
  });
  return { zl, parts };
}
export const plPrice = (R: Route, it: Item) => plEst(R, it).zl * PLN;

/** Spain: autopista rate × km */
export function esEst(R: Route, it: Item, cfg: PlCfg) {
  let eur = 0;
  const by = byRegion(R, it, (p, d) => {
    const i = ESOP.findIndex((o) => inBox(p, o.x));
    eur += d * (i < 0 ? (cfg.km['ES'] ?? KM0['ES']) : ESOP[i].r);
    return i < 0 ? 'pl.es.other' : 'pl.es.' + i;
  });
  return { eur, by };
}
export const ptRate = (cfg: PlCfg) => kmRate(cfg, 'PT') * (cfg.ptcls === 2 ? 1.75 : 1);
export const hrRate = (cfg: PlCfg, now: Date) => kmRate(cfg, 'HR') * (hrSummer(now) ? 1.1 : 1);

function kmPrice(p: Plan, it: Item): number {
  const { route: R, cfg } = p;
  if (it.cc === 'FR' && cfg.km['FR'] == null) return frPrice(R, it, cfg);
  if (it.cc === 'IT' && cfg.km['IT'] == null) return itPrice(R, it, cfg);
  if (it.cc === 'PL' && cfg.km['PL'] == null) return plPrice(R, it);
  if (it.cc === 'ES') return esEst(R, it, cfg).eur;
  if (it.cc === 'PT') return it.km * ptRate(cfg);
  if (it.cc === 'HR') return it.km * hrRate(cfg, p.now);
  return it.km * kmRate(cfg, it.cc) * frMul(cfg, it.cc);
}

/** price of one stretch, € (0 for a vignette the user already has) */
export function price(p: Plan, it: Item): number {
  if (it.kind === 'vig') {
    if (p.cfg.own[it.cc]) return 0;
    return pickVig(p.cfg, it.cc, tripDays(p), p.now)?.price ?? 0;
  }
  if (it.kind === 'sp' && it.sp) return spPrice(p.cfg, it.sp, p.now);
  return kmPrice(p, it);
}
/** the vignette price without «already have it» (shown struck through) */
export const vigFull = (p: Plan, it: Item) => pickVig(p.cfg, it.cc, tripDays(p), p.now)?.price ?? 0;
