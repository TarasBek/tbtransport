/* 🔌 The one Supabase connection. Only files in core/ use it; screens go through services. */
import { InjectionToken, inject } from '@angular/core';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { APP_CONFIG } from './config';

export const SUPABASE = new InjectionToken<SupabaseClient>('SUPABASE', {
  factory: () => {
    const c = inject(APP_CONFIG);
    /* the default storage key is the old app's too, so a signed-in user stays signed in */
    return createClient(
      c.supabaseUrl || 'https://invalid.supabase.co',
      c.supabaseKey || 'missing',
      {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      },
    );
  },
});
