/* ⭐ Saved routes: the same JSON as the old planner (docs «data/users/<uid>/<id>», field json), so both apps open them. */
import { type LatLng } from '../km';
import {
  type Detour,
  type DetState,
  type FrSeg,
  type Item,
  type Place,
  type Plan,
  type Route,
  isDet,
} from './model';
import { SP0 } from './tariffs';
import { thin } from './geo';

interface PackedItem {
  id: string;
  kind: Item['kind'];
  cc: string;
  a: number;
  b: number;
  km: number;
  name: string;
  sp: string;
  ff: number | '';
}
/** a Mapy.com road may not be kept: only its places are saved, opening calculates it again */
export interface PackedPlaces {
  from: Place;
  to: Place;
  via: Place | null;
  days: string;
  again: true;
}
type PackedDet = Omit<Detour, 'v'> & { v?: number };
export interface Packed {
  from: Place;
  to: Place;
  via: Place | null;
  days: string;
  avoid: Record<string, boolean>;
  det: Record<string, PackedDet>;
  route: {
    xwp: LatLng[] | null;
    co: LatLng[];
    cum: number[];
    t: number[];
    km: number;
    min: number;
    countries: Route['countries'];
    frx: FrSeg[] | null;
    items: PackedItem[];
  };
  whole: { url: string; leaks: number } | null;
}
export interface Saved {
  id: string;
  name: string;
  sum: string;
  saved: string;
  json: string;
}

const r5 = (v: number) => Math.round(v * 1e5) / 1e5;
const g5 = (g: LatLng): LatLng => [r5(g[0]), r5(g[1])];

/** route points kept: every n-th (≤ ~1400) plus every point a stretch, detour or country refers to */
function keptPoints(p: Plan): number[] {
  const R = p.route,
    n = R.co.length,
    step = Math.max(1, Math.ceil(n / 1400)),
    keep = new Set<number>([0, n - 1]);
  for (let i = 0; i < n; i += step) keep.add(i);
  for (const it of R.items) {
    keep.add(it.a).add(it.b);
    const d = p.det[it.id];
    if (isDet(d)) keep.add(d.i0).add(d.i1);
  }
  for (const c of R.countries) keep.add(Math.min(c.a, n - 1)).add(Math.min(c.b, n - 1));
  for (const g of R.frx ?? []) keep.add(g.a).add(g.b);
  return [...keep].sort((a, b) => a - b);
}

function packDet(d: Detour, map: Map<number, number>): PackedDet {
  return {
    ok: true,
    v: d.v,
    i0: map.get(d.i0) ?? 0,
    i1: map.get(d.i1) ?? 0,
    km: d.km,
    min: d.min,
    dKm: d.dKm,
    dMin: d.dMin,
    toEnd: !!d.toEnd,
    bIn: d.bIn ? g5(d.bIn) : null,
    bOut: d.bOut ? g5(d.bOut) : null,
    anch: d.anch.map((a) => ({ g: g5(a.g), f: a.f })),
    pts: thin(d.pts, 400).map(g5),
  };
}

export function packRoute(
  p: Plan,
  e: { from: Place; to: Place; via: Place | null },
  name: (it: Item) => string,
  whole: Packed['whole'],
): Packed {
  const R = p.route,
    n = R.co.length,
    K = keptPoints(p),
    map = new Map(K.map((k, j) => [k, j]));
  const at = (i: number) => map.get(Math.min(i, n - 1)) ?? 0;
  const det: Record<string, PackedDet> = {};
  for (const [id, d] of Object.entries(p.det)) if (isDet(d)) det[id] = packDet(d, map);
  return {
    from: e.from,
    to: e.to,
    via: e.via,
    days: p.days,
    avoid: p.avoid,
    det,
    whole,
    route: {
      xwp: R.xwp,
      co: K.map((k) => g5(R.co[k])),
      cum: K.map((k) => Math.round(R.cum[k] * 100) / 100),
      t: K.map((k) => Math.round(R.t[k])),
      km: R.km,
      min: R.min,
      countries: R.countries.map((c) => ({ cc: c.cc, a: at(c.a), b: at(c.b) })),
      frx: R.frx ? R.frx.map((g) => ({ ...g, a: at(g.a), b: at(g.b) })) : null,
      items: R.items.map((it) => ({
        id: it.id,
        kind: it.kind,
        cc: it.cc,
        a: at(it.a),
        b: at(it.b),
        km: it.km,
        name: name(it),
        sp: it.sp?.id ?? '',
        ff: it.ff ?? '',
      })),
    },
  };
}

export function unpackRoute(o: Packed): {
  route: Route;
  avoid: Record<string, boolean>;
  det: Record<string, DetState>;
  from: Place;
  to: Place;
  via: Place | null;
  days: string;
} {
  const r = o.route;
  const items: Item[] = r.items.map((it) => ({
    id: it.id,
    kind: it.kind,
    cc: it.cc,
    a: it.a,
    b: it.b,
    km: it.km,
    ff: it.ff === '' || it.ff == null ? null : it.ff,
    saved: it.name,
    ...(it.sp
      ? { sp: SP0.find((s) => s.id === it.sp) ?? { id: it.sp, cc: it.cc, p: 0, b: [0, 0, 0, 0] } }
      : {}),
  }));
  const det: Record<string, DetState> = {};
  for (const [id, d] of Object.entries(o.det ?? {}))
    det[id] = { ...d, v: d.v ?? 1, anch: d.anch ?? [], bIn: d.bIn ?? null, bOut: d.bOut ?? null };
  return {
    route: {
      xwp: r.xwp ?? null,
      co: r.co,
      cum: r.cum,
      t: r.t,
      km: r.km,
      min: r.min,
      countries: r.countries ?? [],
      frx: r.frx ?? null,
      items,
    },
    avoid: o.avoid ?? {},
    det,
    from: o.from,
    to: o.to,
    via: o.via ?? null,
    days: o.days ?? '',
  };
}
