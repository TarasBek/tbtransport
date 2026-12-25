/* 🗄 Small settings kept on the phone (language, theme, last choices). Same keys as the old app. */
import { Injectable } from '@angular/core';

export const KEYS = {
  lang: 'tb_lang',
  theme: 'tb_theme',
  vatBack: 'tb_vr',
  lastPos: 'tb_lastpos',
  vignettes: 'tb_vig',
  calc: 'tb_calc',
  driveShared: 'tb_gdshared',
} as const;
export type Key = (typeof KEYS)[keyof typeof KEYS];

@Injectable({ providedIn: 'root' })
export class LocalSettings {
  /** reading can fail in private windows; then there is simply no saved value */
  get(key: Key): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  /** saving can fail when storage is full or blocked; the setting then lasts until the app closes */
  set(key: Key, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      return;
    }
  }
}
