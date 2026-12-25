/* 📍 Addresses for a new load (TomTom search, German answers as in the old app) and the route between them. */
import { Injectable, inject } from '@angular/core';
import { type LatLng } from '../lib/km';
import { placeOf, sameTown, townParts, type LoadPlace, type TtHit } from '../lib/load-place';
import { APP_CONFIG } from './config';

const API = 'https://api.tomtom.com/';
const LIMIT = 6;
const TOWN_LIMIT = 5;
const M_PER_KM = 1000;
const S_PER_MIN = 60;

@Injectable({ providedIn: 'root' })
export class LoadPlaces {
  private readonly key = inject(APP_CONFIG).tomtomKey;

  /** addresses and places as you type */
  async search(q: string): Promise<LoadPlace[]> {
    const r = await this.find(q, { limit: String(LIMIT), typeahead: 'true' });
    return r.map((h) => placeOf(h, q)).filter((p): p is LoadPlace => !!p);
  }

  /** an address the search does not know: only its town is looked up; [] when that fails too */
  async town(q: string): Promise<LoadPlace[]> {
    for (const t of townParts(q)) {
      const hits = (
        await this.find(t, { limit: String(TOWN_LIMIT), idxSet: 'Geo,PAD,Str' }).catch(() => [])
      ).filter((h) => sameTown(h, t));
      if (hits.length) return hits.map((h) => placeOf(h, q)).filter((p): p is LoadPlace => !!p);
    }
    return [];
  }

  /** km and minutes of the fastest route through the points */
  async route(points: LatLng[]): Promise<{ km: number; min: number }> {
    const q = new URLSearchParams({
      key: this.key,
      travelMode: 'car',
      routeType: 'fastest',
      routeRepresentation: 'summaryOnly',
    });
    const r = await fetch(
      API + 'routing/1/calculateRoute/' + points.map((p) => p.join(',')).join(':') + '/json?' + q,
    );
    if (!r.ok) throw new Error('route_' + r.status);
    const s = (
      (await r.json()) as {
        routes: { summary: { lengthInMeters: number; travelTimeInSeconds?: number } }[];
      }
    ).routes[0].summary;
    return {
      km: Math.round(s.lengthInMeters / M_PER_KM),
      min: Math.round((s.travelTimeInSeconds ?? 0) / S_PER_MIN),
    };
  }

  private async find(q: string, p: Record<string, string>): Promise<TtHit[]> {
    const qs = new URLSearchParams({ key: this.key, language: 'de-DE', ...p });
    const r = await fetch(API + 'search/2/search/' + encodeURIComponent(q) + '.json?' + qs);
    if (!r.ok) throw new Error('search_' + r.status);
    return ((await r.json()) as { results?: TtHit[] }).results ?? [];
  }
}
