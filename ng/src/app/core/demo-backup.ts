/* 🧪 Demo backup: two made-up copies on a pretend Drive; restoring counts the records and writes nothing. */
import { Injectable } from '@angular/core';
import { backupDocs } from '../lib/backup';
import { Backup } from './backup';

const DAY_MS = 864e5;
const WEEK_DAYS = 7;

@Injectable()
export class DemoBackup extends Backup {
  private made = Date.now() - 2 * DAY_MS;
  override async lastAt(): Promise<number> {
    return this.made;
  }
  override async auto(): Promise<void> {
    /* nothing runs by itself in the demo */
  }
  override async makeNow(): Promise<boolean> {
    this.made = Date.now();
    return true;
  }
  override async copies(): Promise<{ id: string; at: string }[]> {
    return [0, WEEK_DAYS].map((d, i) => ({
      id: 'demo' + i,
      at: new Date(this.made - d * DAY_MS).toISOString(),
    }));
  }
  override async read(): Promise<unknown> {
    return {
      app: 'TB Transport',
      docs: { fahrtenbuch: [{ id: 't1', data: {} }], ausgaben: [{ id: 'e1', data: {} }] },
    };
  }
  override async restore(j: unknown): Promise<number> {
    const b = backupDocs(j);
    if (!b) throw new Error('not_backup');
    return Object.values(b.docs).reduce((n, l) => n + (l?.length ?? 0), 0);
  }
}
