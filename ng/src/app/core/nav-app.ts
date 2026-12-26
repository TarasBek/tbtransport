/* 🧭 The navigation app the planner opens routes in; kept on the phone like the theme. */
import { Injectable, inject, signal } from '@angular/core';
import { asNavApp, type NavApp } from '../lib/planner/nav';
import { KEYS, LocalSettings } from './storage';

@Injectable({ providedIn: 'root' })
export class NavChoice {
  private readonly settings = inject(LocalSettings);
  readonly app = signal<NavApp>(asNavApp(this.settings.get(KEYS.navApp)));

  set(v: string): void {
    const app = asNavApp(v);
    this.settings.set(KEYS.navApp, app);
    this.app.set(app);
  }
}
