/* 🛣 Kilometres of a trip in the form: a quick straight-line guess from the town list, then TomTom by road. */
import { Injectable, inject } from '@angular/core';
import { Cities } from '../../core/cities';
import { Routing, StopNotFound, type Route } from '../../core/routing';
import { positionOf } from '../../lib/cities';
import { distanceKm } from '../../lib/km';
import { ROAD_FACTOR } from '../../lib/trip';
import { type Point, type TripDraft } from './trip.model';

export type KmResult =
  { ok: true; route: Route } | { ok: false; key: string; params?: Record<string, string | number> };

const stopsOf = (d: TripDraft): Point[] => [
  d.from,
  ...d.via.filter((v) => v.c.trim() || v.a.trim()),
  d.to,
];

@Injectable({ providedIn: 'root' })
export class TripKm {
  private readonly cities = inject(Cities);
  private readonly routing = inject(Routing);

  /** both ends are filled in enough to ask TomTom */
  ready(d: TripDraft): boolean {
    return d.from.c.trim().length >= 3 && d.to.c.trim().length >= 3;
  }

  /** straight line × 1.25 between known towns; 0 when a town is not in the list */
  guess(d: TripDraft): number {
    const pos = stopsOf(d)
      .filter((p) => p.c.trim())
      .map((p) => p.g ?? positionOf(this.cities.list(), p.c));
    if (pos.some((p) => !p)) return 0;
    let km = 0;
    for (let i = 1; i < pos.length; i++)
      km += distanceKm(pos[i - 1] as [number, number], pos[i] as [number, number]);
    return Math.round(km * ROAD_FACTOR);
  }

  async byRoad(d: TripDraft): Promise<KmResult> {
    try {
      return {
        ok: true,
        route: await this.routing.route(
          stopsOf(d).map((p) => ({ city: p.c, street: p.a, pos: p.g })),
        ),
      };
    } catch (e) {
      if (!(e instanceof StopNotFound))
        return {
          ok: false,
          key:
            e instanceof Error && e.message === 'no_route' ? 'trips.km.noRoute' : 'trips.km.failed',
        };
      const last = stopsOf(d).length - 1;
      return {
        ok: false,
        key:
          e.index === 0 ? 'trips.km.noFrom' : e.index === last ? 'trips.km.noTo' : 'trips.km.noVia',
        params: { n: e.index },
      };
    }
  }
}
