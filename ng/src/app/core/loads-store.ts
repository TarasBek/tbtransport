/* 📦 The loads exchange (database functions tb_loads_*, tb_free_*, tb_load_* in supabase/market.sql).
   A copy stays on the phone (key «loads», as in the old app), so the lists open without internet. */
import { Injectable, inject, signal } from '@angular/core';
import { type Signature } from '../lib/docs.model';
import { type HistoryEvent } from '../lib/load-history';
import { type Load } from '../lib/loads.model';
import { Auth } from './auth';
import { BOARD_TOPIC, Live, userTopic } from './live';
import { OfflineDb } from './offline-db';
import { SUPABASE } from './supabase';

interface FreeMe {
  place?: string;
  until?: string;
}
export interface LoadsData {
  mine: Load[];
  board: Load[];
  free: FreeMe | null;
  lost: Load[];
  /** unread chat messages per load (and driver, for a dispatcher) */
  unread: Unread[];
  fleet?: Fleet | null;
}
export interface Unread {
  load: string;
  driver?: string;
  n: number;
}
export type EcmrSigs = Partial<Record<'sender' | 'receiver', Signature & { token?: string }>>;
export interface Reviews {
  stars?: { avg?: number; n: number };
  list?: { stars: number; text?: string; at?: string; by?: string }[];
}
export interface CrewMember {
  id: string;
  name?: string;
  vehicle?: string;
  phone?: string;
  load?: { from: string; to: string } | null;
}
/** my fleet: the firm I drive for (owner), or my own drivers (crew) and the join code */
export interface Fleet {
  owner?: { company?: string; name?: string } | null;
  crew?: CrewMember[];
  code?: string | null;
}
export interface Alert {
  id: number;
  q?: string;
  kmin?: number | string;
  body?: string;
  wmax?: number | string;
  r?: number;
}
/* the same shape as the old app's copy, so both can read it */
const EMPTY: LoadsData = { mine: [], board: [], free: null, lost: [], unread: [] };

@Injectable({ providedIn: 'root' })
export class LoadsStore {
  private readonly sb = inject(SUPABASE);
  private readonly auth = inject(Auth);
  private readonly offline = inject(OfflineDb);
  private readonly live = inject(Live);
  /** null while the first copy loads */
  readonly data = signal<LoadsData | null>(null);
  /** translation key or error code of the last failed reload; the copy on the phone is still shown */
  readonly error = signal('');

  async rpc<T = unknown>(fn: string, args?: Record<string, unknown>): Promise<T> {
    const { data, error } = await this.sb.rpc(fn, args);
    if (error) throw error;
    return data as T;
  }

  /** the driver's lists; on failure the copy from the phone */
  async load(): Promise<void> {
    const uid = this.uid();
    try {
      const [mine, board, free, lost, unread, fleet] = await Promise.all([
        this.rpc<Load[]>('tb_loads_mine'),
        this.rpc<Load[]>('tb_loads_board'),
        this.rpc<FreeMe | null>('tb_free_me'),
        this.rpc<Load[]>('tb_bids_lost').catch(() => []),
        this.rpc<Unread[]>('tb_msg_unread').catch(() => []),
        this.rpc<Fleet | null>('tb_fleet_list').catch(() => null),
      ]);
      const d: LoadsData = {
        mine: (mine ?? []).filter((l) => !l.own),
        board: board ?? [],
        free,
        lost: lost ?? [],
        unread: unread ?? [],
        fleet,
      };
      this.data.set(d);
      this.error.set('');
      await this.offline
        .saveKey(uid, 'loads', d)
        .catch(() => undefined); /* the copy is only a convenience */
    } catch (e) {
      this.error.set(String((e as { message?: string }).message ?? e));
      if (!this.data()) this.data.set((await this.offline.key<LoadsData>(uid, 'loads')) ?? EMPTY);
    }
  }

  /** calls back when something in my loads or on the board changed; → stop */
  watch(changed: () => void): () => void {
    return this.live.listen([userTopic(this.uid()), BOARD_TOPIC], changed);
  }

  take(id: string, price: number): Promise<unknown> {
    return this.rpc('tb_load_take', { p_id: id, p_price: price });
  }
  bid(id: string, price: number): Promise<unknown> {
    return this.rpc('tb_load_bid', { p_id: id, p_price: price });
  }
  unbid(id: string): Promise<unknown> {
    return this.rpc('tb_bid_drop', { p_id: id });
  }
  decline(id: string): Promise<unknown> {
    return this.rpc('tb_load_decline', { p_id: id });
  }
  step(id: string, status: string): Promise<unknown> {
    return this.rpc('tb_load_step', { p_id: id, p_status: status });
  }
  orderOk(id: string): Promise<unknown> {
    return this.rpc('tb_order_ok', { p_id: id });
  }
  cancel(id: string): Promise<unknown> {
    return this.rpc('tb_load_cancel', { p_id: id });
  }
  rate(id: string, stars: number, text: string | null): Promise<unknown> {
    return this.rpc('tb_load_rate', { p_id: id, p_stars: stars, p_text: text });
  }
  paid(id: string, yes: boolean): Promise<unknown> {
    return this.rpc('tb_load_paid', { p_id: id, p_paid: yes });
  }
  position(lat: number, lng: number): Promise<unknown> {
    return this.rpc('tb_load_pos', { p_lat: lat, p_lng: lng });
  }
  /** «I am free»: where and for how many hours; 0 hours switches it off */
  free(at: [number, number] | null, place: string, hours: number): Promise<unknown> {
    return this.rpc('tb_free_set', {
      p_lat: at?.[0] ?? null,
      p_lng: at?.[1] ?? null,
      p_place: place || null,
      p_hours: hours,
    });
  }
  alerts(): Promise<Alert[]> {
    return this.rpc<Alert[]>('tb_alerts_list').then((r) => r ?? []);
  }
  addAlert(a: Omit<Alert, 'id'>): Promise<unknown> {
    return this.rpc('tb_alert_add', { p: a });
  }
  delAlert(id: number): Promise<unknown> {
    return this.rpc('tb_alert_del', { p_id: id });
  }
  /** the signed CMR photos (links to the driver's own Drive) */
  pod(id: string, files: { url: string; type: string }[]): Promise<unknown> {
    return this.rpc('tb_load_pod', { p_id: id, p_files: files });
  }
  invoice(id: string, inv: unknown): Promise<unknown> {
    return this.rpc('tb_load_invoice', { p_id: id, p: inv });
  }
  history(id: string): Promise<HistoryEvent[]> {
    return this.rpc<HistoryEvent[]>('tb_load_history', { p_id: id }).then((r) => r ?? []);
  }
  /** both e-CMR signatures (and the sign links already made) */
  ecmr(id: string): Promise<EcmrSigs> {
    return this.rpc<EcmrSigs>('tb_ecmr_list', { p_id: id }).then((r) => r ?? {});
  }
  /** a one-time sign link for the sender or receiver; → its token */
  ecmrToken(id: string, role: 'sender' | 'receiver'): Promise<string> {
    return this.rpc<string>('tb_ecmr_new', { p_id: id, p_role: role });
  }
  fleetCode(): Promise<unknown> {
    return this.rpc('tb_fleet_code');
  }
  /** → the firm's name */
  fleetJoin(code: string): Promise<string> {
    return this.rpc<string>('tb_fleet_join', { p_code: code });
  }
  /** a driver's vehicle in my fleet, or the driver out of it */
  fleetSet(driver: string, vehicle: string | null, remove: boolean): Promise<unknown> {
    return this.rpc('tb_fleet_set', { p_driver: driver, p_vehicle: vehicle, p_remove: remove });
  }
  /** who of my fleet drives this load (null: I do) */
  crew(id: string, driver: string | null): Promise<unknown> {
    return this.rpc('tb_load_crew', { p_id: id, p_driver: driver });
  }
  /** a counter offer from the dispatcher, accepted */
  counterOk(id: string, price: number): Promise<unknown> {
    return this.rpc('tb_counter_ok', { p_id: id, p_price: price });
  }
  reviews(id: string): Promise<Reviews | null> {
    return this.rpc<Reviews | null>('tb_reviews', { p_id: id, p_driver: null });
  }

  uid(): string {
    const u = this.auth.user();
    if (!u) throw new Error('not_signed_in');
    return u.id;
  }
}
