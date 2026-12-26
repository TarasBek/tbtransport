/* 📡 «Something changed» signals between phones, over Supabase Realtime. A signal carries no data: whoever hears it reads
   the new state the usual way, with its own rights. The database sends them for loads (tb_loads_ping, tb_bids_ping in
   supabase/market.sql); the driver's phone sends them for the public status. */
import { Injectable, inject } from '@angular/core';
import { Observable, filter, fromEvent, merge, share, throttleTime } from 'rxjs';
import { SUPABASE } from './supabase';

const EVENT = 'ping';
/** one tap can change several rows: read once a second at most */
const PAUSE_MS = 1000;

/** loads of one user (sent by the database) */
export const userTopic = (uid: string): string => 'tb-u-' + uid;
/** the list of open loads (sent by the database) */
export const BOARD_TOPIC = 'tb-board';
/** the public status: named like the link, so only people who have the link can listen */
export const statusTopic = (token: string | null | undefined, uid: string): string =>
  'tb-status-' + (token || uid);

@Injectable({ providedIn: 'root' })
export class Live {
  private readonly sb = inject(SUPABASE);
  private readonly heardOn = new Map<string, Observable<void>>();

  /** calls back after a signal, and when the page is looked at again (signals sent meanwhile may be lost); → stop */
  listen(topics: readonly string[], changed: () => void): () => void {
    const awake = fromEvent(document, 'visibilitychange').pipe(
      filter(() => document.visibilityState === 'visible'),
    );
    const sub = merge(awake, ...topics.map((t) => this.signals(t)))
      .pipe(throttleTime(PAUSE_MS, undefined, { leading: true, trailing: true }))
      .subscribe(changed);
    return () => sub.unsubscribe();
  }

  /** never fails: without it the others see the change a minute later */
  async ping(topic: string): Promise<void> {
    const listening = this.sb.getChannels().some((c) => c.topic === 'realtime:' + topic),
      ch = this.sb.channel(topic);
    await ch.httpSend(EVENT, {}).catch(() => undefined);
    if (!listening) await this.sb.removeChannel(ch);
  }

  /** one connection per topic, however many screens listen */
  protected signals(topic: string): Observable<void> {
    const known = this.heardOn.get(topic);
    if (known) return known;
    const made = new Observable<void>((s) => {
      const ch = this.sb
        .channel(topic)
        .on('broadcast', { event: EVENT }, () => s.next())
        .subscribe();
      return () => void this.sb.removeChannel(ch);
    }).pipe(share());
    this.heardOn.set(topic, made);
    return made;
  }
}
