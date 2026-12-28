/* 🧪 Demo road planner: a few known places and straight-line routes with made-up country and toll sections. */
import { Injectable } from '@angular/core';
import { type Place, type TtFeature, type TtRouteArgs, type TtSection } from '../lib/planner/model';
import { type PlaceHit } from '../lib/planner/places';
import { type LatLng } from '../lib/km';
import { type MapyRoad } from '../lib/planner/mapy';
import { MapyApi } from './mapy-api';
import { PlannerApi } from './planner-api';

const KNOWN: Place[] = [
  { label: 'Wien, AT', g: [48.2, 16.37], cc: 'AT' },
  { label: 'Lyon, FR', g: [45.76, 4.84], cc: 'FR' },
  { label: 'Milano, IT', g: [45.46, 9.19], cc: 'IT' },
  { label: 'Budapest, HU', g: [47.5, 19.04], cc: 'HU' },
];
const STEPS = 120;
const M_PER_DEG = 90_000;
const M_PER_S = 25;
const SLOWER = 1.3;
const DETOUR_DEG = 0.3;
const MAPY_KM_PER_DEG = 95;
const MAPY_KMH = 75;

/** a rough country by position (only for the demo) */
function ccOf(lat: number, lon: number): string {
  if (lon < 6) return 'FR';
  if (lat < 46.4) return 'IT';
  if (lon < 9.5) return 'CH';
  return lon < 17 ? 'AT' : 'HU';
}
function sections(co: [number, number][], free: boolean): Record<string, TtSection[]> {
  const country: TtSection[] = [];
  let s = 0;
  for (let i = 1; i <= co.length; i++)
    if (i === co.length || ccOf(co[i][1], co[i][0]) !== ccOf(co[s][1], co[s][0])) {
      country.push({
        startPointIndex: s,
        endPointIndex: i - 1,
        countryCodeISO2: ccOf(co[s][1], co[s][0]),
      });
      s = i;
    }
  if (free) return { country };
  const paid = (c: TtSection) => ['FR', 'IT'].includes(c.countryCodeISO2 ?? '');
  const vig = (c: TtSection) => ['AT', 'HU', 'CH'].includes(c.countryCodeISO2 ?? '');
  return {
    country,
    tollRoad: country
      .filter(paid)
      .map(({ startPointIndex, endPointIndex }) => ({ startPointIndex, endPointIndex })),
    tollVignette: country.filter(vig),
  };
}
function line(locs: [number, number][]): [number, number][] {
  const co: [number, number][] = [];
  for (let k = 0; k + 1 < locs.length; k++)
    for (let i = 0; i < STEPS; i++) {
      const t = i / STEPS;
      co.push([
        locs[k][0] + (locs[k + 1][0] - locs[k][0]) * t,
        locs[k][1] + (locs[k + 1][1] - locs[k][1]) * t,
      ]);
    }
  co.push(locs[locs.length - 1]);
  return co;
}

@Injectable()
export class DemoPlannerApi extends PlannerApi {
  override async route(a: TtRouteArgs): Promise<TtFeature[]> {
    const free = !!a.avoid?.includes('tollRoads') || !!a.avoidAreas?.length;
    const locs = a.locations.slice();
    if (free) {
      const p = locs[0],
        q = locs[locs.length - 1];
      locs.splice(1, 0, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + DETOUR_DEG]);
    }
    const co = line(locs);
    let m = 0;
    for (let i = 1; i < co.length; i++)
      m += Math.hypot(co[i][0] - co[i - 1][0], co[i][1] - co[i - 1][1]) * M_PER_DEG;
    const sec = (m / M_PER_S) * (free ? SLOWER : 1);
    return [
      {
        geometry: { coordinates: co },
        properties: {
          summary: { lengthInMeters: m, travelTimeInSeconds: sec },
          sections: sections(co, free),
          progress: [
            { pointIndex: 0, travelTimeInSeconds: 0 },
            { pointIndex: co.length - 1, travelTimeInSeconds: sec },
          ],
        },
      },
    ];
  }
  override async search(text: string): Promise<PlaceHit[] | 'none'> {
    const s = text.toLowerCase();
    return KNOWN.filter((k) => k.label.toLowerCase().includes(s)).map((place) => ({ place }));
  }
  override async find(s: { town: string }): Promise<Place | null> {
    const t = s.town.toLowerCase();
    return KNOWN.find((k) => t && k.label.toLowerCase().startsWith(t)) ?? null;
  }
  override async here(): Promise<Place> {
    return KNOWN[0];
  }
}

/** a toll-free road of its own, a little north of the straight line */
@Injectable()
export class DemoMapyApi extends MapyApi {
  override async road(pts: LatLng[]): Promise<MapyRoad> {
    const [a, b] = [pts[0], pts[pts.length - 1]],
      km = Math.hypot(a[0] - b[0], a[1] - b[1]) * MAPY_KM_PER_DEG;
    const co = Array.from({ length: STEPS + 1 }, (_, i): LatLng => {
      const t = i / STEPS;
      return [a[0] + (b[0] - a[0]) * t + Math.sin(Math.PI * t), a[1] + (b[1] - a[1]) * t];
    });
    return { co, km, min: (km / MAPY_KMH) * 60 };
  }
}
