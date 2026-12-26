/* 🛠 The app owner's tools (table app_admins decides who): app statistics, ideas from users, firm checks. */
import { Injectable, inject } from '@angular/core';
import { type FirmCheck, type Idea, type OwnerStats } from '../lib/owner.model';
import { SUPABASE } from './supabase';

const IDEAS_MAX = 300;

@Injectable({ providedIn: 'root' })
export class Owner {
  private readonly sb = inject(SUPABASE);

  private ownerAnswer: Promise<boolean> | null = null;
  /** asked once per start: it does not change while the app runs */
  isOwner(): Promise<boolean> {
    this.ownerAnswer ??= Promise.resolve(this.sb.rpc('is_app_admin')).then(
      ({ data, error }) => !error && !!data,
      () => {
        this.ownerAnswer = null;
        return false;
      },
    );
    return this.ownerAnswer;
  }
  async stats(): Promise<OwnerStats> {
    const { data, error } = await this.sb.rpc('tb_admin_stats');
    if (error) throw error;
    return data as OwnerStats;
  }
  /** a new idea from another user, as it comes (e-mail of the sender) */
  watchIdeas(me: string, onNew: (email: string) => void): void {
    this.sb
      .channel('feedback-' + crypto.randomUUID())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'feedback' }, (p) => {
        const row = p.new as { user_id?: string; email?: string };
        if (row.user_id !== me) onNew(row.email ?? '');
      })
      .subscribe();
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
