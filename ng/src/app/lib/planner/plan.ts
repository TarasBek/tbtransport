/* 🧮 The whole route at once: which stretches are avoided, totals, diesel per country (as the old planner). */
import { type CountrySpan, type Detour, type Item, type Plan, isDet } from './model';
import { price } from './prices';
import { DP, DPX } from './tariffs';

/** the detour of an avoided stretch, if it is ready */
export function detOf(p: Plan, it: Item): Detour | null {
  const d = p.det[it.id];
  return p.avoid[it.id] && isDet(d) ? d : null;
}
/** a bigger avoided stretch whose detour already goes round this one */
export function coveredBy(p: Plan, it: Item): Item | null {
  let c: Item | null = null;
  for (const o of p.route.items)
    if (o !== it && detOf(p, o) && o.a <= it.a && o.b >= it.b && o.b - o.a > it.b - it.a) c = o;
  return c;
}
/** avoided with its own detour (not inside a bigger one) */
export const ownDetour = (p: Plan, it: Item) => (coveredBy(p, it) ? null : detOf(p, it));
/** avoided stretches with their own detour, in driving order */
export const avList = (p: Plan) =>
  p.route.items.filter((it) => ownDetour(p, it)).sort((x, y) => x.a - y.a);
export const allAvoided = (p: Plan) =>
  p.route.items.length > 0 && p.route.items.every((it) => detOf(p, it) || coveredBy(p, it));

export const dAuto = (p: Plan) => p.cfg.dmode !== 'fix';
/** diesel at the pump in a country, €/l */
export function dPrice(p: Plan, cc: string): number {
  if (!dAuto(p)) return p.cfg.diesel || 0;
  return p.cfg.dp?.[cc] ?? DP[cc] ?? DPX[cc] ?? 2.05;
}
/** the price is only an estimate (outside the EU bulletin) */
export const dEst = (p: Plan, cc: string) => dAuto(p) && p.cfg.dp?.[cc] == null && DP[cc] == null;
export const dieselEur = (p: Plan, km: number, cc: string) =>
  ((km * (p.cfg.l100 || 0)) / 100) * dPrice(p, cc);

export interface DieselRow {
  cc: string;
  km: number;
  l: number;
  p: number;
  eur: number;
}
/** diesel cost along the route, split by country (detours added to their country) */
export function dieselByCountry(p: Plan): DieselRow[] {
  const R = p.route,
    seen = new Map<string, { cc: string; km: number }>();
  const add = (cc: string, km: number) => {
    const r = seen.get(cc);
    if (r) r.km += km;
    else seen.set(cc, { cc, km });
  };
  const cs: CountrySpan[] = R.countries.length
    ? R.countries
    : [{ cc: '', a: 0, b: R.co.length - 1 }];
  for (const c of cs) {
    const km = (R.cum[c.b] || 0) - (R.cum[c.a] || 0);
    if (km > 0) add(c.cc, km);
  }
  for (const it of R.items) {
    const d = ownDetour(p, it);
    if (d) add(it.cc, d.dKm);
  }
  return [...seen.values()].map((r) => {
    const km = Math.max(0, r.km);
    return {
      cc: r.cc,
      km,
      l: (km * (p.cfg.l100 || 0)) / 100,
      p: dPrice(p, r.cc),
      eur: dieselEur(p, km, r.cc),
    };
  });
}
/** where to fill up: the cheapest and the dearest country with ≥ 60 km, when they differ by ≥ 8 cents */
export function fuelTip(p: Plan, rows: DieselRow[]): { best: DieselRow; worst: DieselRow } | null {
  const c = rows.filter((r) => r.km >= 60 && r.cc).sort((a, b) => a.p - b.p);
  const best = c[0],
    worst = c[c.length - 1];
  return dAuto(p) && best && worst && worst.p - best.p >= 0.08 ? { best, worst } : null;
}

export interface Totals {
  /** tolls still paid */
  tot: number;
  /** tolls without any detour */
  base: number;
  dKm: number;
  dMin: number;
  /** extra diesel of the detours */
  dDiesel: number;
  fuel: number;
  /** money saved by the detours (tolls − extra diesel) */
  saved: number;
}
export function totals(p: Plan): Totals {
  let tot = 0,
    base = 0,
    dKm = 0,
    dMin = 0,
    dDiesel = 0;
  for (const it of p.route.items) {
    const pr = price(p, it),
      d = ownDetour(p, it);
    base += pr;
    if (d) {
      dKm += d.dKm;
      dMin += d.dMin;
      dDiesel += dieselEur(p, d.dKm, it.cc);
    }
    if (!detOf(p, it) && !coveredBy(p, it)) tot += pr;
  }
  const fuel = dieselByCountry(p).reduce((s, r) => s + r.eur, 0);
  return { tot, base, dKm, dMin, dDiesel, fuel, saved: base - tot - dDiesel };
}
/** tolls + diesel of a route with no detours (to compare route variants) */
export function cost(p: Plan): { toll: number; fuel: number; all: number } {
  const q: Plan = { ...p, avoid: {}, det: {} };
  const toll = q.route.items.reduce((s, it) => s + price(q, it), 0);
  const fuel = dieselByCountry(q).reduce((s, r) => s + r.eur, 0);
  return { toll, fuel, all: toll + fuel };
}
/** detour shorter than the stretch it replaces counts as saving: net = toll − extra diesel */
export const netOf = (p: Plan, it: Item, d: Detour) => price(p, it) - dieselEur(p, d.dKm, it.cc);
