/* 💾 Weekly copy of the user's records to his own Google Drive (TB Transport/Backup, no photos), the list of
   copies and restoring one – the same files and rules as the old app, so either app reads the other's copies. */
import { Injectable, inject } from '@angular/core';
import {
  BACKUP_EVERY_MS,
  BACKUP_KEEP,
  BACKUP_ROW,
  BACKUP_TAG,
  type BackupDoc,
  backupDocs,
  backupName,
  makeBackup,
} from '../lib/backup';
import { Auth } from './auth';
import { Drive } from './drive';
import { SUPABASE } from './supabase';

const PAGE = 1000;
const BATCH = 200;
const LOCK = 'tb-backup';

@Injectable({ providedIn: 'root' })
export class Backup {
  private readonly sb = inject(SUPABASE);
  private readonly auth = inject(Auth);
  private readonly drive = inject(Drive);

  /** when the last copy was made (0: never) */
  async lastAt(): Promise<number> {
    const { data, error } = await this.sb
      .from('docs')
      .select('data')
      .eq('ns', BACKUP_ROW.ns)
      .eq('id', BACKUP_ROW.id)
      .maybeSingle();
    if (error) throw error;
    return Number((data?.data as { at?: number } | null)?.at) || 0;
  }

  /** a copy when the last one is a week old and the Drive is connected; one tab at a time */
  async auto(): Promise<void> {
    if (!this.auth.user() || navigator.onLine === false) return;
    const run = () =>
      this.runOnce().catch(() => undefined); /* tried again next time the app opens */
    if (navigator.locks?.request)
      await navigator.locks.request(LOCK, { ifAvailable: true }, (l) => (l ? run() : null));
    else await run();
  }

  private async runOnce(): Promise<void> {
    if (Date.now() - (await this.lastAt()) < BACKUP_EVERY_MS || !(await this.drive.accessToken()))
      return;
    await this.makeNow();
  }

  /** makes a copy now; false when there is nothing to save yet */
  async makeNow(): Promise<boolean> {
    const b = makeBackup(
      await this.rows(),
      await this.status(),
      this.auth.user()?.email ?? '',
      new Date(),
    );
    if (!b.n) return false; /* an empty copy would push good ones out */
    await this.drive.upload(new Blob([JSON.stringify(b.out)], { type: 'application/json' }), {
      type: 'application/json',
      kind: 'backup',
      tag: BACKUP_TAG,
      name: backupName(new Date()),
    });
    const { error } = await this.sb
      .from('docs')
      .upsert({ user_id: this.uid(), ...BACKUP_ROW, data: { at: Date.now() } });
    if (error) throw error;
    for (const f of (await this.drive.list(BACKUP_TAG)).slice(BACKUP_KEEP))
      await this.drive.trash(f.id);
    return true;
  }

  /** the copies on the Drive, newest first; null when the Drive is not connected */
  async copies(): Promise<{ id: string; at: string }[] | null> {
    if (!(await this.drive.accessToken(true))) return null;
    return (await this.drive.list(BACKUP_TAG)).slice(0, BACKUP_KEEP);
  }

  async read(id: string): Promise<unknown> {
    return JSON.parse(await this.drive.text(id)) as unknown;
  }

  /** writes a copy's records back (deleted ones return, changed ones become as in the copy, new ones stay); the count */
  async restore(j: unknown): Promise<number> {
    const b = backupDocs(j);
    if (!b) throw new Error('not_backup');
    let n = 0;
    for (const [ns, list] of Object.entries(b.docs)) n += await this.put(ns, list ?? []);
    if (b.status) {
      const { error } = await this.sb
        .from('status')
        .upsert({ user_id: this.uid(), state: b.status });
      if (error) throw error;
      n++;
    }
    return n;
  }

  private async put(ns: string, list: BackupDoc[]): Promise<number> {
    for (let i = 0; i < list.length; i += BATCH) {
      const rows = list
        .slice(i, i + BATCH)
        .map((d) => ({ user_id: this.uid(), ns, id: d.id, data: d.data }));
      const { error } = await this.sb.from('docs').upsert(rows);
      if (error) throw error;
    }
    return list.length;
  }

  private async rows(): Promise<{ ns: string; id: string; data: unknown }[]> {
    const out: { ns: string; id: string; data: unknown }[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await this.sb
        .from('docs')
        .select('ns,id,data')
        .order('ns')
        .order('id')
        .range(from, from + PAGE - 1);
      if (error) throw error;
      out.push(...(data ?? []));
      if ((data ?? []).length < PAGE) return out;
    }
  }

  private async status(): Promise<unknown> {
    const { data, error } = await this.sb
      .from('status')
      .select('state')
      .eq('user_id', this.uid())
      .maybeSingle();
    if (error) throw error;
    return data?.state ?? null;
  }

  private uid(): string {
    const id = this.auth.user()?.id;
    if (!id) throw new Error('not_signed_in');
    return id;
  }
}
