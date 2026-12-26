/* 👤 The user's own profile (Cabinet → Profile, database function tb_me): name, phone, company, firm data.
   The status page shows a copy of it, so the two never disagree. */
import { Injectable, computed, inject, signal } from '@angular/core';
import { environment } from '../../environments/environment';
import { SUPABASE } from './supabase';

/** the role the old app reads to build its menu (shared key) */
export const ROLE_KEY = 'tb_role';

interface MeFirm {
  vies?: string;
  ins?: string;
  addr?: string;
  zip?: string;
  city?: string;
  country?: string;
  gisa?: string;
  email?: string;
}
export interface Me {
  user_id?: string;
  role?: 'driver' | 'logist';
  name?: string;
  phone?: string;
  company?: string;
  vat?: string;
  vat_status?: string;
  vehicle?: string;
  ins_company?: string;
  ins_until?: string;
  firm?: MeFirm;
  lang?: string;
  vat_note?: string | null;
  admin?: boolean;
  lic_until?: string | null;
  dl_until?: string | null;
  ins_file?: { url: string; type?: string; name?: string } | null;
  terms_at?: string | null;
}

@Injectable({ providedIn: 'root' })
export class MeService {
  private readonly sb = inject(SUPABASE);
  /** null until loaded or when there is no profile yet */
  readonly me = signal<Me | null>(null);
  /** driver ↔ dispatcher switch: the app owner only */
  readonly canSwitchRole = computed(() => !!this.me()?.admin);

  async load(): Promise<Me | null> {
    if (environment.demo) return this.me();
    const { data, error } = await this.sb.rpc('tb_me');
    if (!error && data) this.me.set(data as Me);
    return this.me();
  }

  /** name, company, phone (digits only) and vehicle; the role stays as it is */
  async save(v: { name: string; company: string; phone: string; vehicle: string }): Promise<Me> {
    const p = {
      p_role: this.me()?.role ?? 'driver',
      p_name: v.name,
      p_company: v.company || null,
      p_phone: v.phone,
      p_vehicle: v.vehicle || null,
    };
    const { data, error } = await this.sb.rpc('tb_me_set', p);
    if (error) throw error;
    this.me.set(data as Me);
    return data as Me;
  }

  /** driver ↔ dispatcher (the app owner only, as in the old app); the menu follows */
  async setRole(role: 'driver' | 'logist'): Promise<void> {
    const { data, error } = await this.sb.rpc('tb_me_set', { p_role: role });
    if (error) throw error;
    if (data) this.me.set(data as Me);
    localStorage.setItem(ROLE_KEY, role);
  }

  /** how many people signed up with my invite link, and how many of them use the app */
  async refStats(): Promise<{ n: number; active?: number } | null> {
    const { data, error } = await this.sb.rpc('tb_ref_stats');
    return error || !data ? null : (data as { n: number; active?: number });
  }

  /** came by an invite link: tell the server once (a new account only; the server decides) */
  async refSet(code: string): Promise<boolean> {
    const { error } = await this.sb.rpc('tb_ref_set', { p_code: code });
    return !error;
  }
}
