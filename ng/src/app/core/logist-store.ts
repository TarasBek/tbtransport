/* 🏢 The dispatcher's side of the exchange: own loads with drivers' offers, own and free drivers, statistics,
   drivers' invoices (tb_loads_mine, tb_free_drivers, tb_partners_list, tb_logist_stats, tb_logist_invoices). */
import { Injectable, inject, signal } from '@angular/core';
import { type DriverInvoice, type Driver, type Load, type LogistStats } from '../lib/loads.model';
import { LoadsStore, type Unread } from './loads-store';
import { OfflineDb } from './offline-db';

export interface LogistData {
  mine: Load[];
  drivers: Driver[];
  partners: Driver[];
  unread: Unread[];
}
const EMPTY: LogistData = { mine: [], drivers: [], partners: [], unread: [] };
const OFFLINE_KEY = 'loads_lg';

@Injectable({ providedIn: 'root' })
export class LogistStore {
  private readonly loads = inject(LoadsStore);
  private readonly offline = inject(OfflineDb);
  readonly data = signal<LogistData | null>(null);
  readonly error = signal('');

  async load(): Promise<void> {
    const uid = this.loads.uid(),
      rpc = this.loads.rpc.bind(this.loads);
    try {
      const [mine, drivers, partners, unread] = await Promise.all([
        rpc<Load[]>('tb_loads_mine'),
        rpc<Driver[]>('tb_free_drivers'),
        rpc<Driver[]>('tb_partners_list').catch(() => []),
        rpc<Unread[]>('tb_msg_unread').catch(() => []),
      ]);
      const d = {
        mine: (mine ?? []).filter((l) => l.own),
        drivers: drivers ?? [],
        partners: partners ?? [],
        unread: unread ?? [],
      };
      this.data.set(d);
      this.error.set('');
      await this.offline
        .saveKey(uid, OFFLINE_KEY, d)
        .catch(() => undefined); /* the copy is only a convenience */
    } catch (e) {
      this.error.set(String((e as { message?: string }).message ?? e));
      if (!this.data())
        this.data.set((await this.offline.key<LogistData>(uid, OFFLINE_KEY)) ?? EMPTY);
    }
  }

  stats(from: string, to: string): Promise<LogistStats> {
    return this.loads.rpc<LogistStats>('tb_logist_stats', { p_from: from, p_to: to });
  }
  invoices(): Promise<DriverInvoice[]> {
    return this.loads.rpc<DriverInvoice[]>('tb_logist_invoices').then((r) => r ?? []);
  }
  accept(id: string, driver: string, price: number): Promise<unknown> {
    return this.loads.rpc('tb_bid_accept', { p_id: id, p_driver: driver, p_price: price });
  }
  refuse(id: string, driver: string, price: number): Promise<unknown> {
    return this.loads.rpc('tb_bid_decline', { p_id: id, p_driver: driver, p_price: price });
  }
  counter(id: string, driver: string, price: number): Promise<unknown> {
    return this.loads.rpc('tb_bid_counter', { p_id: id, p_driver: driver, p_price: price });
  }
  /** a driver to my own drivers (or off them) */
  partner(driver: string, on: boolean): Promise<unknown> {
    return this.loads.rpc('tb_partner_set', { p_driver: driver, p_on: on });
  }
  /** a tracking link for the client; → its token */
  share(id: string): Promise<string> {
    return this.loads.rpc<string>('tb_load_share', { p_id: id });
  }
  paySent(id: string, on: boolean): Promise<unknown> {
    return this.loads.rpc('tb_load_paysent', { p_id: id, p_on: on });
  }
  post(p: unknown): Promise<unknown> {
    return this.loads.rpc('tb_load_post', { p });
  }
}
