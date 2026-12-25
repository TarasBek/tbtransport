/* 🗺 The planner map: route, paid stretches and detours drawn over an outline of Europe (SVG, as the old page). */
import { type LatLng } from '../km';
import { type Item, type Plan } from './model';
import { coveredBy, detOf, ownDetour } from './plan';
import { thin } from './geo';

/** Web-Mercator into the coordinates of the Europe outline */
export function proj(g: LatLng): [number, number] {
  const r = Math.PI / 180,
    S0 = 639.5499514278786;
  return [
    S0 * g[1] * r + 126.98508805751246,
    -S0 * Math.log(Math.tan(Math.PI / 4 + (g[0] * r) / 2)) + 937.5216028501393,
  ];
}
export const pathD = (pts: LatLng[]) =>
  'M' +
  pts
    .map((p) => {
      const q = proj(p);
      return q[0].toFixed(2) + ',' + q[1].toFixed(2);
    })
    .join('L');

export type SegKind = 'vig' | 'sp' | 'km';
export interface MapSeg {
  it: Item;
  d: string;
  /** avoided (drawn faint and dashed) */
  off: boolean;
  /** the green detour line, if any */
  det: string | null;
}
export interface MapView {
  viewBox: string;
  /** unit: map width / 340, for line widths */
  u: number;
  base: string;
  countries: { cc: string; d: string }[];
  segs: MapSeg[];
  start: [number, number];
  end: [number, number];
  /** exact French toll stations */
  gates: [number, number][];
}

function frame(pts: [number, number][]) {
  let x0 = 1e9,
    x1 = -1e9,
    y0 = 1e9,
    y1 = -1e9;
  for (const p of pts)
    [x0, x1, y0, y1] = [
      Math.min(x0, p[0]),
      Math.max(x1, p[0]),
      Math.min(y0, p[1]),
      Math.max(y1, p[1]),
    ];
  const Rr = 0.66;
  let w = Math.max((x1 - x0) * 1.2, 40),
    h = w * Rr;
  if ((y1 - y0) * 1.25 > h) {
    h = (y1 - y0) * 1.25;
    w = h / Rr;
  }
  const cx = (x0 + x1) / 2,
    cy = (y0 + y1) / 2;
  return { viewBox: [cx - w / 2, cy - h / 2, w, h].map((v) => v.toFixed(2)).join(' '), u: w / 340 };
}

export function mapView(p: Plan): MapView {
  const R = p.route,
    f = frame(R.co.map(proj));
  const cl = R.countries.length ? R.countries : [{ cc: '', a: 0, b: R.co.length - 1 }];
  const countries = cl
    .map((c) => ({ cc: c.cc, pts: thin(R.co.slice(c.a, c.b + 1), 300) }))
    .filter((c) => c.pts.length > 1)
    .map((c) => ({ cc: c.cc, d: pathD(c.pts) }));
  const segs: MapSeg[] = [];
  for (const it of R.items) {
    const seg = thin(R.co.slice(it.a, it.b + 1), 300);
    if (seg.length < 2) continue;
    const d = ownDetour(p, it),
      dp = d ? thin(d.pts, 300) : [];
    segs.push({
      it,
      d: pathD(seg),
      off: !!detOf(p, it) || !!coveredBy(p, it),
      det: dp.length > 1 ? pathD(dp) : null,
    });
  }
  const gates = (R.frx ?? [])
    .flatMap((g) => [g.a, g.b])
    .map((ix) => proj(R.co[Math.min(ix, R.co.length - 1)]));
  return {
    ...f,
    base: pathD(thin(R.co, 700)),
    countries,
    segs,
    gates,
    start: proj(R.co[0]),
    end: proj(R.co[R.co.length - 1]),
  };
}
