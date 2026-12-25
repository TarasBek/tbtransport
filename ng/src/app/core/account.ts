/* 🔑 The account itself: password, signing out, deleting it with all data (as the old app does). */
import { Injectable, inject } from '@angular/core';
import { SUPABASE } from './supabase';

@Injectable({ providedIn: 'root' })
export class Account {
  private readonly sb = inject(SUPABASE);

  /** how this account signs in: Google, e-mail + password, or both */
  async providers(): Promise<{ google: boolean; password: boolean; email: string }> {
    const u = (await this.sb.auth.getUser()).data.user;
    const p = (u?.app_metadata?.['providers'] as string[] | undefined) ?? [
      String(u?.app_metadata?.['provider'] ?? ''),
    ];
    const google = p.includes('google');
    return { google, password: p.includes('email') || !google, email: u?.email ?? '' };
  }

  async setPassword(p: string): Promise<void> {
    const { error } = await this.sb.auth.updateUser({ password: p });
    if (error) throw error;
  }

  async signOut(): Promise<void> {
    await this.sb.auth.signOut();
  }

  /** deletes the account and every record in the cloud; then this phone forgets everything but the language */
  async deleteForever(): Promise<void> {
    const { error } = await this.sb.rpc('tb_delete_me');
    if (error) throw error;
    await this.sb.auth
      .signOut({ scope: 'local' })
      .catch(() => undefined); /* the account is gone either way */
    const lang = localStorage.getItem('tb_lang');
    localStorage.clear();
    if (lang) localStorage.setItem('tb_lang', lang);
    indexedDB.deleteDatabase('tb-offline');
  }

  /** an idea for the developer (table feedback) */
  async sendIdea(text: string, page: string, version: string): Promise<void> {
    const u = (await this.sb.auth.getUser()).data.user;
    const { error } = await this.sb
      .from('feedback')
      .insert({ user_id: u?.id, email: u?.email, text, page, app_version: version });
    if (error) throw error;
  }
}
