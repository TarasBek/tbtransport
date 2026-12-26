/* 🚐 The user's own status (table `status`, one JSON per user), kept on the phone too; saving works offline
   (it waits in the shared queue). The profile's name, phone and firm are laid over it, as in the old app. */
import { Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BLANK_STATUS, toStatus, type StatusState } from '../lib/status';
import { Auth } from './auth';
import { APP_CONFIG } from './config';
import { DocsQueue } from './docs-queue';
import { isNetworkError } from './errors';
import { Live, statusTopic } from './live';
import { type Me } from './me';
import { OfflineDb } from './offline-db';
import { SUPABASE } from './supabase';
import { Toasts } from './toasts';

const day = (x?: string): string => (x ? x.split('-').reverse().join('.') : '');

/** name, phone and firm from the profile onto the status */
export function overlay(s: StatusState, me: Me | null): StatusState {
  if (!me) return s;
  const f = me.firm ?? {},
    firm = { ...s.firm };
  const addr = [f.addr, [f.zip, f.city].filter(Boolean).join(' '), f.country]
    .filter(Boolean)
    .join(', ');
  if (me.company) firm.name = me.company;
  if (addr) firm.addr = addr;
  if (me.vat) firm.uid = me.vat;
  if (me.ins_company)
    firm.cmr = me.ins_company + (me.ins_until ? ' · bis ' + day(me.ins_until) : '');
  if (f.gisa && !firm.other) firm.other = 'GISA ' + f.gisa;
  const vehicle = me.vehicle && !s.vehicle.model ? { ...s.vehicle, model: me.vehicle } : s.vehicle;
  return {
    ...s,
    name: me.name || s.name,
    phone: me.phone ? '+' + me.phone : s.phone,
    company: me.company || s.company,
    firm,
    vehicle,
  };
}

@Injectable({ providedIn: 'root' })
export class StatusStore {
  private readonly sb = inject(SUPABASE);
  private readonly auth = inject(Auth);
  private readonly offline = inject(OfflineDb);
  private readonly queue = inject(DocsQueue);
  private readonly toasts = inject(Toasts);
  private readonly cfg = inject(APP_CONFIG);
  /** null while loading */
  readonly state = signal<StatusState | null>(null);
  /** the link for logists (?s=code once one was made, otherwise ?u=id) */
  readonly link = signal('');
  private readonly live = inject(Live);
  /** the code of the link, when it has one */
  private token: string | null = null;

  constructor() {
    /* a status saved offline has just been sent */
    this.queue.sent.pipe(takeUntilDestroyed()).subscribe(() => this.tell());
  }

  async load(): Promise<void> {
    const uid = this.uid();
    if (!this.state())
      await this.fromCopy(uid); /* show the copy on the phone while asking the server */
    const { data, error } = await this.sb
      .from('status')
      .select('state,share_token')
      .eq('user_id', uid)
      .maybeSingle();
    if (!error) {
      const st = toStatus(data?.state ?? BLANK_STATUS);
      /* the same as the copy already shown: keep it, so what is being typed stays */
      if (JSON.stringify(st) !== JSON.stringify(this.state())) this.state.set(st);
      await this.offline.saveKey(uid, 'status', st);
      this.token = (data?.share_token as string | null) ?? null;
      this.link.set(this.linkFor(uid, this.token));
      return;
    }
    await this.fromCopy(uid);
    this.state.update((s) => s ?? toStatus(BLANK_STATUS));
    if (!this.link()) this.link.set(this.linkFor(uid, null));
  }

  /** the last state on this phone (a change still waiting to be sent wins) */
  private async fromCopy(uid: string): Promise<void> {
    const waiting = (await this.offline.queue(uid).catch(() => []))
      .filter((o) => o.t === 'status')
      .pop();
    const cached =
      waiting && waiting.t === 'status'
        ? waiting.state
        : await this.offline.key(uid, 'status').catch(() => null);
    if (cached) this.state.set(toStatus(cached));
  }

  async save(s: StatusState): Promise<void> {
    const uid = this.uid(),
      state = { ...s, updated: new Date().toISOString() };
    this.state.set(state);
    await this.offline.saveKey(uid, 'status', state);
    const { error } = await this.sb
      .from('status')
      .upsert({ user_id: uid, state, updated_at: state.updated });
    if (!error) return this.tell();
    if (!isNetworkError(error)) throw error;
    await this.queue.add(uid, { t: 'status', state, at: Date.now() });
    this.toasts.show('offline.saved');
  }

  /** the logists who have the page open see the change at once */
  private tell(): void {
    const u = this.auth.user();
    if (u) void this.live.ping(statusTopic(this.token, u.id));
  }

  private linkFor(uid: string, token: string | null): string {
    const base = this.cfg.linkBaseUrl.replace(/\/$/, '');
    const q = token ? 's=' + encodeURIComponent(token) : 'u=' + uid;
    return base ? base + '/?' + q : 'status.html?' + q;
  }

  private uid(): string {
    const u = this.auth.user();
    if (!u) throw new Error('not_signed_in');
    return u.id;
  }
}
