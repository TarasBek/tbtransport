/* The driver's board choices kept on the phone, under the old app's keys: filters (tb_mk_f) and the last position. */
import { Injectable, inject } from '@angular/core';
import { KEYS, LocalSettings } from '../../core/storage';
import { DATES, NO_FILTERS, SORTS, type Filters } from '../../lib/loads';
import { type LatLng } from '../../lib/km';

const DAY = 864e5;

@Injectable({ providedIn: 'root' })
export class BoardPrefs {
  private readonly settings = inject(LocalSettings);

  /** the old app's copy (tb_mk_f) may hold numbers as text and keys this screen does not use */
  filters(): Filters {
    const x = this.raw();
    return {
      ...NO_FILTERS,
      q: String(x['q'] ?? ''),
      date: DATES.find((d) => d === x['date']) ?? 'all',
      kmin: Number(x['kmin']) || 0,
      body: String(x['body'] ?? 'any'),
      wmax: Number(x['wmax']) || 0,
      sort: SORTS.find((d) => d === x['sort']) ?? 'near',
      back: !!x['back'],
    };
  }
  private raw(): Record<string, unknown> {
    try {
      return (
        (JSON.parse(this.settings.get(KEYS.loadsFilters) ?? '{}') as Record<string, unknown>) ?? {}
      );
    } catch {
      return {}; /* a broken copy: start clean */
    }
  }
  lastPos(): LatLng | null {
    try {
      const p = JSON.parse(this.settings.get(KEYS.lastPos) ?? 'null') as {
        lat: number;
        lon: number;
        t: number;
      } | null;
      return p && Date.now() - p.t < DAY ? [p.lat, p.lon] : null;
    } catch {
      return null; /* no usable copy */
    }
  }
  savePos(p: LatLng): void {
    this.settings.set(KEYS.lastPos, JSON.stringify({ lat: p[0], lon: p[1], t: Date.now() }));
  }
  /** the board as a map instead of a list (the old app's «map» choice in tb_mk_f) */
  mapOn(): boolean {
    return !!this.raw()['map'];
  }
  setMap(on: boolean): void {
    this.settings.set(KEYS.loadsFilters, JSON.stringify({ ...this.raw(), map: on }));
  }
  saveFilters(f: Filters): void {
    this.settings.set(KEYS.loadsFilters, JSON.stringify({ ...this.raw(), ...f }));
  }
}
