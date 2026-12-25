/* 🔎 Finding places (petrol stations, parkings …) with the TomTom Search API – the same service the old app uses. */
import { Injectable, inject } from '@angular/core';
import { distanceKm, type LatLng } from '../lib/km';
import { APP_CONFIG } from './config';
import { I18n } from './i18n';

export interface Place {
  name: string;
  address: string;
  pos: LatLng;
  km: number | null;
}

const API = 'https://api.tomtom.com/search/2/';
const SUGGESTIONS = 7;
const NEARBY = 8;
const NEAR_RADIUS_M = 3000;

interface TtResult {
  poi?: { name?: string };
  address?: { freeformAddress?: string };
  position?: { lat: number; lon: number };
}

@Injectable({ providedIn: 'root' })
export class Places {
  private readonly key = inject(APP_CONFIG).tomtomKey;
  private readonly lang = inject(I18n).locale;

  /** places whose name starts like `query` (as you type), nearest first when the position is known */
  search(query: string, near: LatLng | null): Promise<Place[]> {
    const p: Record<string, string> = {
      typeahead: 'true',
      idxSet: 'POI',
      limit: String(SUGGESTIONS),
    };
    if (near) Object.assign(p, { lat: String(near[0]), lon: String(near[1]) });
    return this.get('search/' + encodeURIComponent(query) + '.json', p, near);
  }

  /** places of the given TomTom categories within 3 km, or matching `query` when there are no categories */
  nearby(pos: LatLng, categories: readonly number[], query: string): Promise<Place[]> {
    const p: Record<string, string> = {
      lat: String(pos[0]),
      lon: String(pos[1]),
      radius: String(NEAR_RADIUS_M),
      limit: String(NEARBY),
    };
    if (categories.length)
      return this.get('nearbySearch/.json', { ...p, categorySet: categories.join(',') }, pos);
    return this.get('search/' + encodeURIComponent(query) + '.json', { ...p, idxSet: 'POI' }, pos);
  }

  private async get(
    path: string,
    params: Record<string, string>,
    from: LatLng | null,
  ): Promise<Place[]> {
    const q = new URLSearchParams({ ...params, language: this.lang, key: this.key });
    const r = await fetch(API + path + '?' + q.toString());
    if (!r.ok) throw new Error('tomtom_' + r.status);
    const results = ((await r.json()) as { results?: TtResult[] }).results ?? [];
    return results
      .flatMap((x) => {
        const name = x.poi?.name,
          at = x.position;
        if (!name || !at) return [];
        const pos: LatLng = [at.lat, at.lon];
        return [
          {
            name,
            address: x.address?.freeformAddress ?? '',
            pos,
            km: from ? distanceKm(from, pos) : null,
          },
        ];
      })
      .sort((a, b) => (a.km ?? 0) - (b.km ?? 0));
  }
}
