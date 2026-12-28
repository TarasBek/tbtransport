/* 🗺 Mapy.com routing (https://developer.mapy.com/rest-api-mapy-cz/function/routing/): the toll-free road its app drives.
   Its terms forbid keeping the answers, so a road from here is never saved – only its places are. */
import { Injectable, inject } from '@angular/core';
import { type LatLng } from '../lib/km';
import { type MapyRoad } from '../lib/planner/mapy';
import { APP_CONFIG } from './config';

const API = 'https://api.mapy.com/v1/routing/route';
const TIMEOUT_MS = 20_000;
const M_PER_KM = 1000;
const S_PER_MIN = 60;

interface Line {
  coordinates: [number, number][];
}
interface Answer {
  length: number;
  duration: number;
  /** a GeoJSON feature, or the line itself */
  geometry: { geometry: Line } | Line;
}
const lonLat = (g: LatLng) => g[1] + ',' + g[0];

@Injectable({ providedIn: 'root' })
export class MapyApi {
  private readonly key = inject(APP_CONFIG).mapyKey;

  /** start, stops and end → the road; null without a key */
  async road(pts: LatLng[]): Promise<MapyRoad | null> {
    if (!this.key) return null;
    const q = new URLSearchParams({
      start: lonLat(pts[0]),
      end: lonLat(pts[pts.length - 1]),
      routeType: 'car_fast',
      avoidToll: 'true',
      format: 'geojson',
      apikey: this.key,
    });
    if (pts.length > 2) q.set('waypoints', pts.slice(1, -1).map(lonLat).join(';'));
    const r = await fetch(API + '?' + q.toString(), { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!r.ok) throw new Error('mapy_' + r.status);
    const a = (await r.json()) as Answer,
      line = 'geometry' in a.geometry ? a.geometry.geometry : a.geometry;
    if (!(a.length > 0) || line.coordinates.length < 2) throw new Error('mapy_empty');
    return {
      co: line.coordinates.map((c): LatLng => [c[1], c[0]]),
      km: a.length / M_PER_KM,
      min: a.duration / S_PER_MIN,
    };
  }
}
