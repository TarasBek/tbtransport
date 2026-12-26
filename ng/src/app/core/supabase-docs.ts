/* 📚 DocsStore on Supabase: loads a list once, then only changes travel (own saves locally, other phones' through
   realtime). Without internet: the copy on the phone, and changes wait in the queue (same as the old app). */
import { Injectable, inject, signal } from '@angular/core';
import { Auth } from './auth';
import { DocsStore, type DocList } from './docs-store';
import { isNetworkError } from './errors';
import { OfflineDb, withQueue, type DocRow, type QueueOp } from './offline-db';
import { SUPABASE } from './supabase';
import { Toasts } from './toasts';
import { DocsQueue } from './docs-queue';

const PAGE_SIZE = 1000;
interface Entry {
  rows: ReturnType<typeof signal<DocRow[] | null>>;
  error: ReturnType<typeof signal<string | null>>;
}

@Injectable()
export class SupabaseDocs extends DocsStore {
  private readonly sb = inject(SUPABASE);
  private readonly auth = inject(Auth);
  private readonly offline = inject(OfflineDb);
  private readonly queue = inject(DocsQueue);
  private readonly toasts = inject(Toasts);
  private readonly lists = new Map<string, Entry>();

  constructor() {
    super();
    this.queue.sent.subscribe(() => this.lists.forEach((_e, ns) => void this.load(ns)));
  }

  list(ns: string): DocList {
    let e = this.lists.get(ns);
    if (!e) {
      e = { rows: signal<DocRow[] | null>(null), error: signal<string | null>(null) };
      this.lists.set(ns, e);
      void this.load(ns).then(() => this.listen(ns));
    }
    return { rows: e.rows.asReadonly(), error: e.error.asReadonly() };
  }

  async put(ns: string, id: string, data: unknown): Promise<void> {
    const copy = structuredClone(data);
    this.change(ns, (rows) => [...rows.filter((r) => r.id !== id), { id, data: copy }]);
    const { error } = await this.sb
      .from('docs')
      .upsert({ user_id: this.uid(), ns, id, data: copy, updated_at: new Date().toISOString() });
    if (error) await this.failed(error, { t: 'put', ns, id, data: copy, at: Date.now() });
  }

  async remove(ns: string, id: string): Promise<void> {
    this.change(ns, (rows) => rows.filter((r) => r.id !== id));
    const { error } = await this.sb
      .from('docs')
      .delete()
      .eq('ns', ns)
      .eq('id', id)
      .eq('user_id', this.uid());
    if (error) await this.failed(error, { t: 'del', ns, id, at: Date.now() });
  }

  private uid(): string {
    const u = this.auth.user();
    if (!u) throw new Error('not_signed_in');
    return u.id;
  }

  private async failed(error: unknown, op: QueueOp): Promise<void> {
    if (!isNetworkError(error)) throw error;
    await this.queue.add(this.uid(), op);
    this.toasts.show('offline.saved');
  }

  private change(ns: string, fn: (rows: DocRow[]) => DocRow[]): void {
    const e = this.lists.get(ns);
    if (!e) return;
    const next = fn(e.rows() ?? []);
    e.rows.set(next);
    void this.offline.saveRows(this.uid(), ns, next);
  }

  private async fetchAll(ns: string): Promise<DocRow[]> {
    const out: DocRow[] = [];
    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await this.sb
        .from('docs')
        .select('id,data')
        .eq('ns', ns)
        .range(from, from + PAGE_SIZE - 1);
      if (error) throw error;
      out.push(...(data as DocRow[]));
      if (data.length < PAGE_SIZE) return out;
    }
  }

  private async load(ns: string): Promise<void> {
    const e = this.lists.get(ns);
    if (!e) return;
    const uid = this.uid();
    if (!e.rows())
      await this.fromCopy(
        uid,
        ns,
        e,
      ); /* the copy on the phone at once, fresh rows when they come */
    try {
      const rows = withQueue(ns, await this.fetchAll(ns), await this.offline.queue(uid));
      if (JSON.stringify(rows) !== JSON.stringify(e.rows()))
        e.rows.set(rows); /* no redraw when nothing changed */
      e.error.set(null);
      await this.offline.saveRows(uid, ns, rows);
    } catch (err) {
      if (!e.rows())
        e.error.set(isNetworkError(err) ? 'errors.offlineNoCopy' : 'errors.loadFailed');
    }
  }

  private async fromCopy(uid: string, ns: string, e: Entry): Promise<void> {
    const cached = await this.offline.rows(uid, ns).catch(() => null);
    if (cached && !e.rows()) e.rows.set(withQueue(ns, cached, await this.offline.queue(uid)));
  }

  /** a change from another phone or tab: apply just that row */
  private listen(ns: string): void {
    this.sb
      .channel('docs-' + ns + '-' + crypto.randomUUID())
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'docs', filter: 'user_id=eq.' + this.uid() },
        (p) => {
          const row = (p.new && 'ns' in p.new ? p.new : p.old) as {
            ns?: string;
            id?: string;
            data?: unknown;
          };
          if (row.ns !== ns || !row.id) return;
          const id = row.id;
          if (p.eventType === 'DELETE') this.change(ns, (rows) => rows.filter((r) => r.id !== id));
          else
            this.change(ns, (rows) => [...rows.filter((r) => r.id !== id), { id, data: row.data }]);
        },
      )
      .subscribe();
  }
}
