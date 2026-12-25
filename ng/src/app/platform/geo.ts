/* 📍 Where the phone is. */
import { Injectable } from '@angular/core';
import { type LatLng } from '../lib/km';

const TIMEOUT_MS = 10_000;
const MAX_AGE_MS = 120_000;

export interface Fix {
  lat: number;
  lng: number;
  speed: number | null;
  heading: number | null;
  acc: number;
}
const FIX_TIMEOUT_MS = 20_000;
const FIX_MAX_AGE_MS = 30_000;

@Injectable({ providedIn: 'root' })
export class Geo {
  /** a fresh, exact position with speed and heading (for friends on the map) */
  fix(): Promise<Fix> {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error('no_geo'));
      navigator.geolocation.getCurrentPosition(
        ({ coords: c }) =>
          resolve({
            lat: c.latitude,
            lng: c.longitude,
            speed: c.speed,
            heading: c.heading,
            acc: c.accuracy,
          }),
        (e) => reject(e),
        { enableHighAccuracy: true, timeout: FIX_TIMEOUT_MS, maximumAge: FIX_MAX_AGE_MS },
      );
    });
  }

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
