/* 🛣 Kilometres by road between addresses (TomTom geocoding + routing, fastest route), as the old Trips page. */
import { Injectable, inject } from '@angular/core';
import { ttSplit } from '../lib/trips';
import { type LatLng } from '../lib/km';
import { APP_CONFIG } from './config';

export interface Stop {
  city: string;
  street: string;
  pos: LatLng | null;
}
export interface Route {
  km: number;
  min: number;
  legs: number[];
}
/** which stop TomTom could not find: 0 = start, last = end, others = points in between */
export class StopNotFound extends Error {
  constructor(readonly index: number) {
    super('not_found');
  }
}

const API = 'https://api.tomtom.com/';
const M_PER_KM = 1000;
const S_PER_MIN = 60;

@Injectable({ providedIn: 'root' })
export class Routing {
  private readonly key = inject(APP_CONFIG).tomtomKey;

  async route(stops: readonly Stop[]): Promise<Route> {
    const pts = await Promise.all(stops.map((s, i) => this.where(s, i)));
    const legs = await Promise.all(pts.slice(1).map((b, i) => this.leg(pts[i], b)));
    return {
      km: legs.reduce((t, l) => t + l.km, 0),
      min: legs.reduce((t, l) => t + l.min, 0),
      legs: legs.map((l) => l.km),
    };
  }

  /** the road between two points as a line (for the logists' map); null when TomTom has no route */
  async line(a: LatLng, b: LatLng): Promise<{ p: LatLng[]; km: number; min: number } | null> {
    const q = new URLSearchParams({ routeType: 'fastest', key: this.key });
    const r = await fetch(
      API + 'routing/1/calculateRoute/' + a.join(',') + ':' + b.join(',') + '/json?' + q.toString(),
    );
    if (!r.ok) return null;
    const route = (
      (await r.json()) as {
        routes?: {
          summary: { lengthInMeters: number; travelTimeInSeconds: number };
          legs: { points: { latitude: number; longitude: number }[] }[];
        }[];
      }
    ).routes?.[0];
    if (!route) return null;
    const p = route.legs.flatMap((l) =>
      l.points.map((x): LatLng => [
        Math.round(x.latitude * M_PER_KM) / M_PER_KM,
        Math.round(x.longitude * M_PER_KM) / M_PER_KM,
      ]),
    );
    return {
      p,
      km: Math.round(route.summary.lengthInMeters / M_PER_KM),
      min: Math.round(route.summary.travelTimeInSeconds / S_PER_MIN),
    };
  }

  /** a town («Linz, AT») or address → its position */
  locate(city: string, street = ''): Promise<LatLng | null> {
    return this.geocode(city, street);
  }

  private async where(s: Stop, i: number): Promise<LatLng> {
    const g =
      s.pos ??
      (await this.geocode(s.city, s.street)) ??
      (s.street ? await this.geocode(s.city, '') : null);
    if (!g) throw new StopNotFound(i);
    return g;
  }

  private async geocode(city: string, street: string): Promise<LatLng | null> {
    const c = ttSplit(city),
      q = [street.trim(), c.city].filter(Boolean).join(', ');
    if (!q) return null;
    const p = new URLSearchParams({ limit: '1', key: this.key });
    if (c.cc) p.set('countrySet', c.cc);
    const r = await fetch(
      API + 'search/2/geocode/' + encodeURIComponent(q) + '.json?' + p.toString(),
    );
    if (!r.ok) throw new Error('tomtom_' + r.status);
    const at = ((await r.json()) as { results?: { position: { lat: number; lon: number } }[] })
      .results?.[0]?.position;
    return at ? [at.lat, at.lon] : null;
  }

  private async leg(a: LatLng, b: LatLng): Promise<{ km: number; min: number }> {
    const p = new URLSearchParams({
      routeType: 'fastest',
      routeRepresentation: 'summaryOnly',
      key: this.key,
    });
    const r = await fetch(
      API + 'routing/1/calculateRoute/' + a.join(',') + ':' + b.join(',') + '/json?' + p.toString(),
    );
    if (!r.ok) throw new Error('no_route');
    const s = (
      (await r.json()) as {
        routes?: { summary: { lengthInMeters: number; travelTimeInSeconds: number } }[];
      }
    ).routes?.[0]?.summary;
    if (!s?.lengthInMeters) throw new Error('no_route');
    return {
      km: Math.round(s.lengthInMeters / M_PER_KM),
      min: Math.round(s.travelTimeInSeconds / S_PER_MIN),
    };
  }
}
