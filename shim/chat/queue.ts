/* Chat without signal: a message first goes into a waiting list on the phone, so nothing is lost when the signal drops;
   it leaves the list once the server has it. The list survives closing the app (localStorage). */

export interface QueuedMsg { id: string; load: string; driver: string; txt: string; at: string }

const KEY = 'tb_chat_q';
const read = (): QueuedMsg[] => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
const write = (q: QueuedMsg[]): void => { try { q.length ? localStorage.setItem(KEY, JSON.stringify(q)) : localStorage.removeItem(KEY); } catch (e) { /* private mode: the message is sent right away or lost */ } };

export const chatQueue = {
  all: read,
  add(load: string, driver: string, txt: string): QueuedMsg {
    const m: QueuedMsg = { id: 'q' + Date.now() + Math.random().toString(36).slice(2, 6), load, driver, txt, at: new Date().toISOString() };
    write(read().concat([m])); return m;
  },
  remove(id: string): void { write(read().filter((m) => m.id !== id)); },
  thread(load: string, driver: string): QueuedMsg[] { return read().filter((m) => m.load === load && m.driver === driver); },
};

/** sends what waits, oldest first; stops at the first network error (the rest goes next time) */
let busy = false;
export async function flushChat(send: (m: QueuedMsg) => Promise<unknown>, isNetErr: (e: unknown) => boolean): Promise<void> {
  if (busy || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
  busy = true;
  try {
    for (const m of read()) {
      try { await send(m); } catch (e) { if (isNetErr(e)) break; /* refused by the server (e.g. the load is gone): drop it */ }
      chatQueue.remove(m.id);
    }
  } finally { busy = false; }
}
