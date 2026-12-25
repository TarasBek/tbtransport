/* 📴 The copy of the data on the phone and the queue of changes made without internet.
   Same IndexedDB database, keys and queue format as the old app, so both send each other's waiting changes. */
import { Injectable } from '@angular/core';

export interface DocRow<T = unknown> {
  id: string;
  data: T;
}
export type QueueOp =
  | { t: 'put'; ns: string; id: string; data: unknown; at: number }
  | { t: 'del'; ns: string; id: string; at: number }
  /* the status page's own change (written by the old app; passed on as it is) */
  | { t: 'status'; state: unknown; at: number };

const DB_NAME = 'tb-offline';
const STORE = 'kv';

@Injectable({ providedIn: 'root' })
export class OfflineDb {
  private db: Promise<IDBDatabase> | null = null;

  private open(): Promise<IDBDatabase> {
    this.db ??= new Promise((resolve, reject) => {
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    return this.db;
  }

  private async run<T>(
    mode: IDBTransactionMode,
    fn: (s: IDBObjectStore) => IDBRequest<T> | void,
  ): Promise<T | undefined> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req ? req.result : undefined);
      tx.onerror = () => reject(tx.error);
    });
  }

  /** rows of one page saved on the phone; undefined when there is no copy yet */
  rows(userId: string, ns: string): Promise<DocRow[] | undefined> {
    return this.run<DocRow[]>('readonly', (s) => s.get(key(userId, 'ns:' + ns)));
  }

  saveRows(userId: string, ns: string, rows: DocRow[]): Promise<unknown> {
    return this.run('readwrite', (s) => s.put(rows, key(userId, 'ns:' + ns)));
  }

  /** any other value kept on the phone (the status, the share code …) under the old app's key */
  key<T = unknown>(userId: string, name: string): Promise<T | undefined> {
    return this.run<T>('readonly', (s) => s.get(key(userId, name)));
  }

  saveKey(userId: string, name: string, value: unknown): Promise<unknown> {
    return this.run('readwrite', (s) => s.put(value, key(userId, name)));
  }

  async queue(userId: string): Promise<QueueOp[]> {
    return (await this.run<QueueOp[]>('readonly', (s) => s.get(key(userId, 'queue')))) ?? [];
  }

  /** one change at a time across all open tabs (the old app uses the same lock name) */
  async update(
    userId: string,
    fn: (q: QueueOp[]) => Promise<QueueOp[]> | QueueOp[],
  ): Promise<void> {
    const work = async (): Promise<void> => {
      const left = await fn(await this.queue(userId));
      await this.run('readwrite', (s) => s.put(left, key(userId, 'queue')));
    };
    await (navigator.locks ? navigator.locks.request('tb-queue', work) : work());
  }
}

const key = (userId: string, k: string): string => 'u:' + userId + ':' + k;

/** waiting changes of one page applied on top of what the cloud returned, so nothing disappears before it is sent */
export function withQueue(ns: string, rows: DocRow[], queue: QueueOp[]): DocRow[] {
  const m = new Map(rows.map((r) => [r.id, r.data]));
  for (const op of queue) {
    if (op.t === 'status' || op.ns !== ns) continue;
    if (op.t === 'del') m.delete(op.id);
    else m.set(op.id, op.data);
  }
  return Array.from(m, ([id, data]) => ({ id, data }));
}
