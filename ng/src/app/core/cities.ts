/* 🏙 The town list of the old app (www/places.txt, next to the new app), loaded once when a town field is first used. */
import { Injectable, signal } from '@angular/core';
import { parseCities, type City } from '../lib/cities';

@Injectable({ providedIn: 'root' })
export class Cities {
  private loading: Promise<void> | null = null;
  /** empty until loaded (and in the demo, where the list is not there) */
  readonly list = signal<City[]>([]);

  load(): Promise<void> {
    this.loading ??= fetch('../places.txt')
      .then((r) => (r.ok ? r.text() : ''))
      .then((t) => this.list.set(parseCities(t)))
      .catch(() => this.list.set([])); /* without the list, towns come from TomTom only */
    return this.loading;
  }
}
