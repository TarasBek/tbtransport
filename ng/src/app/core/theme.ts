/* 🌙 Light or dark: the old app's choice (tb_theme: auto / dark / light). The colours are CSS variables in styles.css. */
import { DOCUMENT, DestroyRef, Injectable, inject, signal } from '@angular/core';
import { KEYS, LocalSettings } from './storage';

export type ThemePref = 'auto' | 'dark' | 'light';

@Injectable({ providedIn: 'root' })
export class Theme {
  private readonly settings = inject(LocalSettings);
  private readonly root = inject(DOCUMENT).documentElement;
  private readonly media = matchMedia('(prefers-color-scheme: dark)');
  readonly pref = signal<ThemePref>(asPref(this.settings.get(KEYS.theme)));

  constructor() {
    const apply = (): void => this.apply();
    this.media.addEventListener('change', apply);
    inject(DestroyRef).onDestroy(() => this.media.removeEventListener('change', apply));
    this.apply();
  }

  set(pref: ThemePref): void {
    this.settings.set(KEYS.theme, pref);
    this.pref.set(pref);
    this.apply();
  }

  private apply(): void {
    const p = this.pref();
    const dark = p === 'dark' || (p === 'auto' && this.media.matches);
    this.root.dataset['theme'] = dark ? 'dark' : 'light';
    this.root.classList.remove('pre-dark'); /* index.html's early guess is no longer needed */
  }
}

const asPref = (v: string | null): ThemePref => (v === 'dark' || v === 'light' ? v : 'auto');
