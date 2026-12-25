/* 💬 Chat of one load between the dispatcher and a driver (tb_msgs_get, tb_msg_send). A message first goes into
   a waiting list on the phone (localStorage «tb_chat_q», as in the old app), so nothing is lost when the signal
   drops; it leaves the list once the server has it. */
import { Injectable, inject } from '@angular/core';
import { isNetworkError } from './errors';
import { SUPABASE } from './supabase';

export interface ChatMsg {
  id: number | string;
  me: boolean;
  txt: string;
  at: string;
}
export interface QueuedMsg {
  id: string;
  load: string;
  driver: string;
  txt: string;
  at: string;
}
const KEY = 'tb_chat_q';
const ID_LEN = 4;
const BASE36 = 36;

function read(): QueuedMsg[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? (v as QueuedMsg[]) : [];
  } catch {
    return []; /* a broken list: start empty */
  }
}
function write(q: QueuedMsg[]): void {
  try {
    if (q.length) localStorage.setItem(KEY, JSON.stringify(q));
    else localStorage.removeItem(KEY);
  } catch {
    return; /* private mode: the message is sent right away or lost */
  }
}

@Injectable({ providedIn: 'root' })
export class ChatStore {
  private readonly sb = inject(SUPABASE);
  private flushing = false;

  async messages(load: string, driver: string): Promise<ChatMsg[]> {
    const { data, error } = await this.sb.rpc('tb_msgs_get', { p_id: load, p_driver: driver });
    if (error) throw error;
    return ((data ?? []) as ChatMsg[]).filter((m) => !String(m.id).startsWith('x'));
  }

  waiting(load: string, driver: string): QueuedMsg[] {
    return read().filter((m) => m.load === load && m.driver === driver);
  }

  /** → 'sent', 'waiting' (no signal: it goes out by itself) or throws when the server refused it */
  async send(load: string, driver: string, txt: string): Promise<'sent' | 'waiting'> {
    const m: QueuedMsg = {
      id:
        'q' +
        Date.now() +
        Math.random()
          .toString(BASE36)
          .slice(2, 2 + ID_LEN),
      load,
      driver,
      txt,
      at: new Date().toISOString(),
    };
    write([...read(), m]);
    try {
      await this.post(m);
      this.drop(m.id);
      return 'sent';
    } catch (e) {
      if (isNetworkError(e)) return 'waiting';
      this.drop(m.id);
      throw e;
    }
  }

  /** sends what waits, oldest first; stops at the first network error (the rest goes next time) */
  async flush(): Promise<void> {
    if (this.flushing || navigator.onLine === false) return;
    this.flushing = true;
    try {
      for (const m of read()) {
        if ((await this.attempt(m)) === 'net') break;
        this.drop(m.id); /* sent, or refused by the server (e.g. the load is gone) */
      }
    } finally {
      this.flushing = false;
    }
  }

  private async attempt(m: QueuedMsg): Promise<'ok' | 'net' | 'refused'> {
    try {
      await this.post(m);
      return 'ok';
    } catch (e) {
      return isNetworkError(e) ? 'net' : 'refused';
    }
  }
  private async post(m: QueuedMsg): Promise<void> {
    const { error } = await this.sb.rpc('tb_msg_send', {
      p_id: m.load,
      p_driver: m.driver,
      p_text: m.txt,
    });
    if (error) throw error;
  }
  private drop(id: string): void {
    write(read().filter((m) => m.id !== id));
  }
}
