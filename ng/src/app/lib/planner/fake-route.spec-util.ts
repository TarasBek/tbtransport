/* A tiny fake TomTom for the planner tests: a straight route through given points, countries by longitude. */
import { type TtFeature, type TtRouteArgs } from './model';

/** [lon from, lon to, country] */
const ZONES: [number, number, string][] = [
  [-10, 7.5, 'FR'],
  [7.5, 12, 'IT'],
  [12, 17, 'AT'],
  [17, 25, 'HU'],
];
const cc = (lon: number) => ZONES.find((z) => lon >= z[0] && lon < z[1])?.[2] ?? 'DE';

export interface FakeOpts {
  /** point index ranges on toll roads */
  toll?: [number, number][];
  vignette?: boolean;
  n?: number;
  sec?: number;
}
export function fakeFeature(locs: [number, number][], o: FakeOpts = {}): TtFeature {
  const n = o.n ?? 60,
    coords: [number, number][] = [];
  for (let k = 0; k + 1 < locs.length; k++)
    for (let i = 0; i < n; i++) {
      const t = i / n,
        a = locs[k],
        b = locs[k + 1];
      coords.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  coords.push(locs[locs.length - 1]);
  const country: { startPointIndex: number; endPointIndex: number; countryCodeISO2: string }[] = [];
  let s = 0;
  for (let i = 1; i <= coords.length; i++)
    if (i === coords.length || cc(coords[i][0]) !== cc(coords[s][0])) {
      country.push({ startPointIndex: s, endPointIndex: i - 1, countryCodeISO2: cc(coords[s][0]) });
      s = i;
    }
  const tollRoad = (o.toll ?? []).map(([a, b]) => ({
    startPointIndex: a,
    endPointIndex: Math.min(b, coords.length - 1),
  }));
  const tollVignette = o.vignette
    ? country.filter((c) => c.countryCodeISO2 === 'AT' || c.countryCodeISO2 === 'HU')
    : [];
  let m = 0;
  for (let i = 1; i < coords.length; i++)
    m += Math.hypot(coords[i][0] - coords[i - 1][0], coords[i][1] - coords[i - 1][1]) * 90_000;
  const sec = o.sec ?? m / 25;
  return {
    geometry: { coordinates: coords },
    properties: {
      summary: { lengthInMeters: m, travelTimeInSeconds: sec },
      sections: { country, tollRoad, tollVignette },
      progress: [
        { pointIndex: 0, travelTimeInSeconds: 0 },
        { pointIndex: coords.length - 1, travelTimeInSeconds: sec },
      ],
    },
  };
}
/** routes: with tolls straight, without tolls a little longer and slower, no toll sections */
export const fakeRoutes =
  (opts: FakeOpts = {}) =>
  async (a: TtRouteArgs) => {
    const free = a.avoid?.includes('tollRoads');
    if (!free) return [fakeFeature(a.locations, opts)];
    const [p, q] = [a.locations[0], a.locations[a.locations.length - 1]];
    const mid: [number, number] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 0.2];
    const f = fakeFeature([p, mid, q], { n: 30 });
    f.properties.summary.travelTimeInSeconds *= 1.3;
    return [f];
  };
