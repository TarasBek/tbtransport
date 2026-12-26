/* 🔔 Saves the phone's notification key with the app build (table push_tokens, as the old app). */
import { Injectable, inject } from '@angular/core';
import { Auth } from './auth';
import { SUPABASE } from './supabase';

@Injectable({ providedIn: 'root' })
export class PushTokens {
  private readonly sb = inject(SUPABASE);
  private readonly auth = inject(Auth);

  async save(token: string, build: number): Promise<void> {
    const uid = this.auth.user()?.id;
    if (!uid) return;
    const row = { token, user_id: uid, platform: 'android', updated_at: new Date().toISOString() };
    const { error } = await this.sb
      .from('push_tokens')
      .upsert({ ...row, app_build: build || null }, { onConflict: 'token' });
    if (error)
      await this.sb
        .from('push_tokens')
        .upsert(row, { onConflict: 'token' }); /* an older table without app_build */
  }
}
