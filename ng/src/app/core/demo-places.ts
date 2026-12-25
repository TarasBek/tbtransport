/* 🧪 Demo address search: a few known places, a straight-line route. */
import { Injectable } from '@angular/core';
import { distanceKm, type LatLng } from '../lib/km';
import { type LoadPlace } from '../lib/load-place';
import { LoadPlaces } from './load-places';

const KNOWN: LoadPlace[] = [
  { label: 'AT-1100 Wien', addr: 'Laaer-Berg-Straße 47, 1100 Wien, AT', p: [48.17, 16.39] },
  { label: 'AT-4020 Linz', addr: 'Hafenstraße 3, 4020 Linz, AT', p: [48.31, 14.31] },
  { label: 'AT-8010 Graz', addr: 'Annenstraße 1, 8010 Graz, AT', p: [47.07, 15.43] },
];
const ROAD = 1.25,
  KMH = 70,
  MIN_H = 60;

@Injectable()
export class DemoPlaces extends LoadPlaces {
  override async search(q: string): Promise<LoadPlace[]> {
    const s = q.toLowerCase();
    return KNOWN.filter((k) => k.addr.toLowerCase().includes(s));
  }
  override async town(q: string): Promise<LoadPlace[]> {
    return this.search(q.split(',').pop() ?? q);
  }
  override async route(points: LatLng[]): Promise<{ km: number; min: number }> {
    let km = 0;
    for (let i = 1; i < points.length; i++) km += distanceKm(points[i - 1], points[i]) * ROAD;
    return { km: Math.round(km), min: Math.round((km / KMH) * MIN_H) };
  }
}
