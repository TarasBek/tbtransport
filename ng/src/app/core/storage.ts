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
  cvGroups: 'tb_cv_groups',
  cvHide: 'tb_cv_hide',
  cvAt: 'tb_cv_at',
  cvMin: 'tb_cv_min',
  cvKm: 'tb_cv_km',
  waAsked: 'tb_wa_asked',
  nbAsked: 'tb_nb_asked',
  nbHash: 'tb_nb_hash',
  nbLoads: 'tb_nb_loads',
  loadsView: 'tb_mk_view',
  loadsKm: 'tb_mk_km',
  loadsFilters: 'tb_mk_f',
  loadTolls: 'tb_toll2',
  navApp: 'tb_nav',
  plCfg: 'rp_cfg',
  plFrom: 'rp_from',
  plTo: 'rp_to',
  plVia: 'rp_via',
  plMode: 'rp_mode',
  quoteRate: 'tb_q_rate',
  fuel: 'tb_fuel',
} as const;
/** the name chosen in «Friends on the road», per account */
export const nickKey = (uid: string): `tb_nick_${string}` => `tb_nick_${uid}`;
export type Key = (typeof KEYS)[keyof typeof KEYS] | `tb_nick_${string}` | `tb_seen_${string}`;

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

  remove(key: Key): void {
    try {
      localStorage.removeItem(key);
    } catch {
      return;
    }
  }
}
