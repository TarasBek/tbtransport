/* 🛠 The app owner's tools (table app_admins decides who): app statistics, ideas from users, firm checks. */
import { Injectable, inject } from '@angular/core';
import { type FirmCheck, type Idea, type OwnerStats } from '../lib/owner.model';
import { SUPABASE } from './supabase';

const IDEAS_MAX = 300;

@Injectable({ providedIn: 'root' })
export class Owner {
  private readonly sb = inject(SUPABASE);

  async isOwner(): Promise<boolean> {
    const { data, error } = await this.sb.rpc('is_app_admin');
    return !error && !!data;
  }
  async stats(): Promise<OwnerStats> {
    const { data, error } = await this.sb.rpc('tb_admin_stats');
    if (error) throw error;
    return data as OwnerStats;
  }
  async openIdeas(): Promise<number> {
    const { count } = await this.sb
      .from('feedback')
      .select('id', { count: 'exact', head: true })
      .eq('done', false);
    return count ?? 0;
  }
  async ideas(): Promise<Idea[]> {
    const { data, error } = await this.sb
      .from('feedback')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(IDEAS_MAX);
    if (error) throw error;
    return (data ?? []) as Idea[];
  }
  async setDone(id: number, done: boolean): Promise<void> {
    const { error } = await this.sb.from('feedback').update({ done }).eq('id', id);
    if (error) throw error;
  }
  async removeIdea(id: number): Promise<void> {
    const { error } = await this.sb.from('feedback').delete().eq('id', id);
    if (error) throw error;
  }
  async firms(): Promise<FirmCheck[]> {
    const { data, error } = await this.sb.rpc('tb_firms');
    if (error) throw error;
    return (data ?? []) as FirmCheck[];
  }
  /** confirm (true) or refuse / block (false) */
  async decide(user: string, ok: boolean): Promise<void> {
    const { error } = await this.sb.rpc('tb_firm_decide', { p_user: user, p_ok: ok });
    if (error) throw error;
  }
}
