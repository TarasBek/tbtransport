/* 👥 «Friends on the road»: groups of friends, their members and last points (tables tb_groups, tb_group_members,
   tb_bans, tb_contacts, tb_locations; functions tb_create_group, tb_join_group, tb_group_peek, tb_kick).
   Same tables and rules as the old app. */
import { Injectable, inject, signal } from '@angular/core';
import { type Loc, type Member } from '../lib/convoy';
import { Auth } from './auth';
import { KEYS, LocalSettings } from './storage';
import { SUPABASE } from './supabase';

export interface Group {
  id: string;
  name: string;
  code: string;
  owner: string;
}
export interface GroupView {
  groups: Group[];
  cur: Group | null;
  members: Member[];
  bans: { user_id: string; name?: string | null }[];
  /** user id → WhatsApp digits; null when the contacts table is missing */
  wa: Map<string, string> | null;
  locs: Map<string, Loc>;
  /** I do not share, so I see nobody (mutual.sql) */
  blind: boolean;
}
export type Joined = { id: string; name: string } | { banned: true } | null;
export type Peek = { id: string; name: string; member?: boolean; banned?: boolean } | null;

const EMPTY: GroupView = {
  groups: [],
  cur: null,
  members: [],
  bans: [],
  wa: null,
  locs: new Map(),
  blind: false,
};

@Injectable({ providedIn: 'root' })
export class Groups {
  private readonly sb = inject(SUPABASE);
  private readonly auth = inject(Auth);
  private readonly settings = inject(LocalSettings);
  readonly view = signal<GroupView | null>(null);

  /** groups, then everything about the chosen one (the first when the chosen is gone) */
  async load(curId: string | null, hidden: boolean): Promise<GroupView> {
    const me = this.uid();
    const mem = await this.sb.from('tb_group_members').select('group_id').eq('user_id', me);
    if (mem.error) throw mem.error;
    const ids = ((mem.data ?? []) as { group_id: string }[]).map((r) => r.group_id);
    const groups = ids.length
      ? (((await this.sb.from('tb_groups').select('id,name,code,owner').in('id', ids)).data ??
          []) as Group[])
      : [];
    this.settings.set(KEYS.cvGroups, String(groups.length));
    const cur = groups.find((g) => g.id === curId) ?? groups[0] ?? null;
    const v = cur ? await this.about(cur, me, hidden) : EMPTY;
    const view = { ...v, groups, cur };
    this.view.set(view);
    return view;
  }

  private async about(cur: Group, me: string, hidden: boolean): Promise<GroupView> {
    const m = await this.sb
      .from('tb_group_members')
      .select('user_id,name,joined_at')
      .eq('group_id', cur.id);
    if (m.error) throw m.error;
    const members = (m.data ?? []) as Member[],
      ids = members.map((x) => x.user_id);
    const [b, w, l] = await Promise.all([
      cur.owner === me
        ? this.sb.from('tb_bans').select('user_id,name').eq('group_id', cur.id)
        : Promise.resolve({ data: [] }),
      this.sb.from('tb_contacts').select('user_id,phone').in('user_id', ids),
      this.sb.from('tb_locations').select('*').in('user_id', ids),
    ]);
    let locs = new Map(((l.data ?? []) as Loc[]).map((r) => [r.user_id, r]));
    const blind = hidden || !locs.has(me);
    if (blind) locs = new Map([...locs].filter(([id]) => id === me));
    const wa = w.error
      ? null
      : new Map(
          ((w.data ?? []) as { user_id: string; phone: string }[]).map((r) => [r.user_id, r.phone]),
        );
    return { ...EMPTY, members, bans: (b.data ?? []) as GroupView['bans'], wa, locs, blind };
  }

  async create(name: string, myName: string): Promise<string> {
    const { data, error } = await this.sb.rpc('tb_create_group', { p_name: name, p_me: myName });
    if (error) throw error;
    this.settings.set(KEYS.cvGroups, '1');
    return (data as { id: string }).id;
  }

  async join(code: string, myName: string): Promise<Joined> {
    const { data, error } = await this.sb.rpc('tb_join_group', { p_code: code, p_me: myName });
    if (error) throw error;
    if (data) this.settings.set(KEYS.cvGroups, '1');
    return (data as Joined) ?? null;
  }

  /** which group an invitation is for, before joining (join-link.sql); undefined before that SQL */
  async peek(code: string): Promise<Peek | undefined> {
    const { data, error } = await this.sb.rpc('tb_group_peek', { p_code: code });
    if (error) {
      if (/function|schema cache|does not exist/i.test(error.message)) return undefined;
      throw error;
    }
    return (data as Peek) ?? null;
  }

  async leave(gid: string): Promise<void> {
    const { error } = await this.sb
      .from('tb_group_members')
      .delete()
      .eq('group_id', gid)
      .eq('user_id', this.uid());
    if (error) throw error;
  }

  /** false when the database refused quietly (before mutual.sql) */
  async remove(gid: string): Promise<boolean> {
    const { data, error } = await this.sb.from('tb_groups').delete().eq('id', gid).select('id');
    if (error) throw error;
    return !!data?.length;
  }

  async kick(gid: string, user: string, ban: boolean): Promise<void> {
    const { error } = await this.sb.rpc('tb_kick', { p_group: gid, p_user: user, p_ban: ban });
    if (error) throw error;
  }

  async unban(gid: string, user: string): Promise<void> {
    const { error } = await this.sb
      .from('tb_bans')
      .delete()
      .eq('group_id', gid)
      .eq('user_id', user);
    if (error) throw error;
  }

  /** my name in all my groups and on the map */
  async rename(name: string): Promise<void> {
    const me = this.uid();
    const { error } = await this.sb.from('tb_group_members').update({ name }).eq('user_id', me);
    if (error) throw error;
    await this.sb.from('tb_locations').update({ name }).eq('user_id', me);
  }

  /** my WhatsApp (digits) for people from my groups; null removes it */
  async setWhatsApp(phone: string | null): Promise<void> {
    const me = this.uid();
    const { error } = phone
      ? await this.sb.from('tb_contacts').upsert({ user_id: me, phone })
      : await this.sb.from('tb_contacts').delete().eq('user_id', me);
    if (error) throw error;
  }

  /** somebody joined, left or was removed (live-group.sql): calls back; returns the stop */
  listen(gid: string, changed: () => void): () => void {
    const ch = this.sb
      .channel('group-' + gid + '-' + crypto.randomUUID())
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'tb_groups', filter: 'id=eq.' + gid },
        changed,
      )
      .subscribe();
    return () => void this.sb.removeChannel(ch);
  }

  uid(): string {
    const u = this.auth.user();
    if (!u) throw new Error('not_signed_in');
    return u.id;
  }
}
