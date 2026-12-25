/* 🔎 Finding places (petrol stations, parkings …) with the TomTom Search API – the same service the old app uses. */
import { Injectable, inject } from '@angular/core';
import { addressLine, type TtAddress } from '../lib/address';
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
  address?: TtAddress;
  position?: { lat: number; lon: number };
}
const AROUND_PIN_M = 120;
const ONE = 1;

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

  /** the address at a point, in one line; '' when TomTom knows none */
  async reverse(pos: LatLng): Promise<string> {
    const q = new URLSearchParams({ language: this.lang, key: this.key });
    const r = await fetch(
      API + 'reverseGeocode/' + pos[0] + ',' + pos[1] + '.json?' + q.toString(),
    );
    if (!r.ok) throw new Error('tomtom_' + r.status);
    const j = (await r.json()) as { addresses?: { address?: TtAddress }[] };
    return addressLine(j.addresses?.[0]?.address);
  }

  /** named places right at a point (a petrol station under the pin) */
  around(pos: LatLng): Promise<Place[]> {
    return this.get(
      'nearbySearch/.json',
      {
        lat: String(pos[0]),
        lon: String(pos[1]),
        radius: String(AROUND_PIN_M),
        limit: String(NEARBY),
      },
      pos,
    );
  }

  /** a town, address or street → its position; null when not found */
  async geocode(query: string): Promise<LatLng | null> {
    const q = new URLSearchParams({
      idxSet: 'Geo,PAD,Addr,Str',
      limit: String(ONE),
      language: this.lang,
      key: this.key,
    });
    const r = await fetch(API + 'search/' + encodeURIComponent(query) + '.json?' + q.toString());
    if (!r.ok) throw new Error('tomtom_' + r.status);
    const p = ((await r.json()) as { results?: TtResult[] }).results?.[0]?.position;
    return p ? [p.lat, p.lon] : null;
  }

  /** streets and addresses as you type, inside a town («Linz, AT») when it is known */
  async streets(query: string, city: string): Promise<Address[]> {
    const [town, cc] = city.split(/,\s*/);
    const p = new URLSearchParams({
      typeahead: 'true',
      idxSet: 'PAD,Addr,Str',
      limit: '6',
      language: this.lang,
      key: this.key,
    });
    if (cc && cc.length === 2) p.set('countrySet', cc.toUpperCase());
    const r = await fetch(
      API +
        'search/' +
        encodeURIComponent(town ? query + ', ' + town : query) +
        '.json?' +
        p.toString(),
    );
    if (!r.ok) throw new Error('tomtom_' + r.status);
    return toAddresses(((await r.json()) as { results?: TtResult[] }).results ?? []);
  }

  /** towns with a postal code («1100» → Wien), optionally in one country */
  async postal(code: string, cc: string): Promise<Address[]> {
    const p = new URLSearchParams({
      typeahead: 'true',
      idxSet: 'Geo',
      limit: '30',
      language: this.lang,
      key: this.key,
    });
    if (cc) p.set('countrySet', cc);
    const r = await fetch(API + 'search/' + encodeURIComponent(code) + '.json?' + p.toString());
    if (!r.ok) throw new Error('tomtom_' + r.status);
    const want = code.replace(/\D/g, '');
    return toAddresses(((await r.json()) as { results?: TtResult[] }).results ?? []).filter((a) =>
      a.postal.replace(/\D/g, '').startsWith(want),
    );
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
            address: addressLine(x.address),
            pos,
            km: from ? distanceKm(from, pos) : null,
          },
        ];
      })
      .sort((a, b) => (a.km ?? 0) - (b.km ?? 0));
  }
}

/** a found street address or postal area */
export interface Address {
  street: string;
  number: boolean;
  postal: string;
  town: string;
  cc: string;
  pos: LatLng;
}

function toAddresses(results: TtResult[]): Address[] {
  const seen = new Set<string>();
  return results.flatMap((x) => {
    const a = x.address,
      at = x.position;
    if (!a?.municipality || !a.countryCode || !at) return [];
    const street = [a.streetName, a.streetNumber].filter(Boolean).join(' ');
    const postal = (a.postalCode ?? '').split(',')[0].trim();
    const key = street + '|' + postal + '|' + a.municipality;
    if (seen.has(key)) return [];
    seen.add(key);
    return [
      {
        street,
        number: !!a.streetNumber,
        postal,
        town: a.municipality,
        cc: a.countryCode,
        pos: [at.lat, at.lon] as LatLng,
      },
    ];
  });
}
