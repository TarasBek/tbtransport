/* 📍 Where the phone is. */
import { Injectable } from '@angular/core';
import { type LatLng } from '../lib/km';

const TIMEOUT_MS = 10_000;
const MAX_AGE_MS = 120_000;

@Injectable({ providedIn: 'root' })
export class Geo {
  /** the current position; rejects when there is no GPS or no permission */
  position(): Promise<LatLng> {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error('no_geo'));
      navigator.geolocation.getCurrentPosition(
        (p) => resolve([p.coords.latitude, p.coords.longitude]),
        (e) => reject(e),
        { enableHighAccuracy: true, timeout: TIMEOUT_MS, maximumAge: MAX_AGE_MS },
      );
    });
  }
}
