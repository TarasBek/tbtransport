/* ⚙️ Settings of the app. They come from config.js (the same file the old app uses), loaded before the app. */
import { InjectionToken } from '@angular/core';

export interface AppConfig {
  supabaseUrl: string;
  supabaseKey: string;
  tomtomKey: string;
  mapyKey: string;
  linkBaseUrl: string;
  publicBaseUrl: string;
}

interface OldConfig {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  TOMTOM_KEY?: string;
  MAPY_KEY?: string;
  LINK_BASE_URL?: string;
  PUBLIC_BASE_URL?: string;
}
declare global {
  interface Window {
    TB_CONFIG?: OldConfig;
  }
}

export const APP_CONFIG = new InjectionToken<AppConfig>('APP_CONFIG', {
  factory: () => {
    const c = window.TB_CONFIG ?? {};
    return {
      supabaseUrl: c.SUPABASE_URL ?? '',
      supabaseKey: c.SUPABASE_ANON_KEY ?? '',
      tomtomKey: c.TOMTOM_KEY ?? '',
      mapyKey: c.MAPY_KEY ?? '',
      linkBaseUrl: c.LINK_BASE_URL ?? '',
      publicBaseUrl: c.PUBLIC_BASE_URL ?? '',
    };
  },
});
