/* 🔧 Car parts: what was bought, exact part number, where, at what km. Personal (docs, ns «parts»), or a list
   shared with a friend («garage»: tables garages, garage_members, garage_parts) – same tables as the old app. */
import { Injectable, inject, signal } from '@angular/core';
import { Auth } from './auth';
import { SUPABASE } from './supabase';

export interface Part {
  id: string;
  cat?: string;
  name?: string;
  model?: string;
  oe?: string;
  spec?: string;
  shop?: string;
  price?: string;
  date?: string;
  km?: string;
  url?: string;
  note?: string;
  by?: string;
}
export interface Garage {
  id: string;
  code: string;
  others: string[];
}
type Data = Omit<Part, 'id'>;

@Injectable({ providedIn: 'root' })
export class PartsStore {
  private readonly sb = inject(SUPABASE);
  private readonly auth = inject(Auth);
  readonly parts = signal<Part[] | null>(null);
  readonly garage = signal<Garage | null>(null);

  async load(): Promise<void> {
    await this.loadGarage().catch(() =>
      this.garage.set(null),
    ); /* without the shared tables: the personal list */
    const g = this.garage();
    const { data, error } = g
      ? await this.sb.from('garage_parts').select('id,data').eq('garage_id', g.id)
      : await this.sb.from('docs').select('id,data').eq('ns', 'parts');
    if (error) throw error;
    const list = ((data ?? []) as { id: string; data: Data }[]).map((r) => ({
      id: r.id,
      ...r.data,
    }));
    this.parts.set(
      list.sort(
        (a, b) =>
          String(b.date ?? '').localeCompare(String(a.date ?? '')) || b.id.localeCompare(a.id),
      ),
    );
  }

  async save(id: string, d: Data): Promise<void> {
    const g = this.garage(),
      now = new Date().toISOString(),
      uid = this.uid();
    const { error } = g
      ? await this.sb
          .from('garage_parts')
          .upsert({ garage_id: g.id, id, data: d, updated_by: uid, updated_at: now })
      : await this.sb
          .from('docs')
          .upsert({ user_id: uid, ns: 'parts', id, data: d, updated_at: now });
    if (error) throw error;
    await this.load();
  }

  async remove(id: string): Promise<void> {
    const g = this.garage();
    const { error } = g
      ? await this.sb.from('garage_parts').delete().eq('garage_id', g.id).eq('id', id)
      : await this.sb.from('docs').delete().eq('ns', 'parts').eq('id', id);
    if (error) throw error;
    await this.load();
  }

  /** a new shared list; the own parts move into it */
  async createGarage(): Promise<string> {
    const { data, error } = await this.sb.rpc('create_garage');
    if (error) throw error;
    await this.loadGarage();
    await this.moveMine();
    await this.load();
    return (typeof data === 'string' ? JSON.parse(data) : data).code as string;
  }

  async joinGarage(code: string): Promise<void> {
    const { error } = await this.sb.rpc('join_garage', { c: code });
    if (error) throw error;
    await this.loadGarage();
    await this.moveMine();
    await this.load();
  }

  /** leaving keeps a personal copy of all parts */
  async leaveGarage(): Promise<void> {
    const g = this.garage(),
      uid = this.uid(),
      copy = this.parts() ?? [];
    if (!g) return;
    if (copy.length) {
      const { error } = await this.sb.from('docs').upsert(
        copy.map(({ id, ...d }) => ({
          user_id: uid,
          ns: 'parts',
          id,
          data: d,
          updated_at: new Date().toISOString(),
        })),
      );
      if (error) throw error;
    }
    const { error } = await this.sb
      .from('garage_members')
      .delete()
      .eq('garage_id', g.id)
      .eq('user_id', uid);
    if (error) throw error;
    this.garage.set(null);
    await this.load();
  }

  private async loadGarage(): Promise<void> {
    const uid = this.uid();
    const { data, error } = await this.sb
      .from('garage_members')
      .select('garage_id')
      .eq('user_id', uid)
      .limit(1);
    if (error) throw error;
    const gid = (data?.[0] as { garage_id?: string } | undefined)?.garage_id;
    if (!gid) return this.garage.set(null);
    const [g, m] = await Promise.all([
      this.sb.from('garages').select('code').eq('id', gid).maybeSingle(),
      this.sb.from('garage_members').select('email,user_id').eq('garage_id', gid),
    ]);
    const others = ((m.data ?? []) as { email?: string; user_id: string }[])
      .filter((x) => x.user_id !== uid)
      .map((x) => x.email || '?');
    this.garage.set({ id: gid, code: (g.data as { code?: string } | null)?.code ?? '', others });
  }

  private async moveMine(): Promise<void> {
    const g = this.garage(),
      uid = this.uid();
    if (!g) return;
    const { data } = await this.sb.from('docs').select('id,data').eq('ns', 'parts');
    const mine = (data ?? []) as { id: string; data: Data }[];
    if (!mine.length) return;
    const email = this.auth.user()?.email ?? '';
    const { error } = await this.sb.from('garage_parts').upsert(
      mine.map((r) => ({
        garage_id: g.id,
        id: r.id,
        data: { by: email, ...r.data },
        updated_by: uid,
      })),
    );
    if (error) throw error;
    await this.sb
      .from('docs')
      .delete()
      .eq('ns', 'parts')
      .in(
        'id',
        mine.map((r) => r.id),
      );
  }

  private uid(): string {
    const u = this.auth.user();
    if (!u) throw new Error('not_signed_in');
    return u.id;
  }
}
