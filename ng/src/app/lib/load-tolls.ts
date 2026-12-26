/* 💶 Tolls of a load's real route for a van up to 3.5 t (as the old app): km on toll roads that are not vignette
   roads × the country's rate. Vignettes are a yearly cost, so they are named, not counted. */
import { distanceKm, type LatLng } from './km';

/** € per km on toll roads by country; others 0.09 */
const RATES: Record<string, number> = {
  FR: 0.13,
  IT: 0.09,
  ES: 0.11,
  PT: 0.12,
  PL: 0.07,
  HR: 0.09,
  GR: 0.07,
  IE: 0.08,
  NO: 0.15,
  RS: 0.06,
  MK: 0.05,
  ME: 0.05,
  TR: 0.04,
  AT: 0.2,
  CH: 0,
  DE: 0,
  NL: 0,
  BE: 0,
  LU: 0,
  DK: 0.1,
  SE: 0.05,
  GB: 0.1,
};
const OTHER = 0.09;

export interface RouteTolls {
  km: number;
  tollKm: number;
  toll: number;
  /** toll-road km by country */
  by: Record<string, number>;
  /** vignette countries on the way */
  vig: string[];
}
interface Section {
  startPointIndex: number;
  endPointIndex: number;
  countryCodeISO2?: string;
}
export interface TollRoute {
  geometry: { coordinates: [number, number][] };
  properties: {
    summary: { lengthInMeters: number };
    sections?: Record<string, Section[] | undefined>;
  };
}

function marks(n: number, list: Section[] | undefined, set: (i: number, s: Section) => void): void {
  for (const x of list ?? [])
    for (let i = x.startPointIndex; i < x.endPointIndex && i < n; i++) set(i, x);
}

export function routeTolls(f: TollRoute): RouteTolls {
  const P: LatLng[] = f.geometry.coordinates.map((c) => [c[1], c[0]]),
    n = P.length,
    sec = f.properties.sections ?? {};
  const cc = new Array<string>(n).fill(''),
    toll = new Uint8Array(n),
    vig = new Uint8Array(n);
  marks(n, sec['country'], (i, s) => (cc[i] = s.countryCodeISO2 ?? ''));
  marks(n, sec['tollRoad'], (i) => (toll[i] = 1));
  marks(n, sec['tollVignette'], (i) => (vig[i] = 1));
  const by: Record<string, number> = {};
  let tk = 0,
    eur = 0;
  for (let i = 0; i < n - 1; i++) {
    if (!toll[i] || vig[i]) continue;
    const d = distanceKm(P[i], P[i + 1]),
      c = cc[i] || '?';
    tk += d;
    eur += d * (RATES[c] ?? OTHER);
    by[c] = (by[c] ?? 0) + d;
  }
  return {
    km: Math.round(f.properties.summary.lengthInMeters / 1000),
    tollKm: Math.round(tk),
    toll: Math.round(eur * 100) / 100,
    by: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, Math.round(v)])),
    vig: [...new Set(cc.filter((c, i) => c && vig[i]))],
  };
}

/** the key the old app keeps a load's tolls under (tb_toll2): a moved start or end asks again */
export const tollKey = (l: { id: string; from_lat: number; to_lat: number }) =>
  l.id + ':' + l.from_lat + ',' + l.to_lat;
/** the newest 300 are kept */
export const TOLL_KEEP = 300;
