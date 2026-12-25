/* 📒 The trip journal of the signed-in user and his list of logists. Screens use this, never the database. */
import { Injectable, computed, inject } from '@angular/core';
import { DocsStore } from '../../core/docs-store';
import { LOGISTS_ID, NS, byNewest, toTrip, type Trip } from './trip.model';

const BASE36 = 36;

@Injectable({ providedIn: 'root' })
export class TripsService {
  private readonly store = inject(DocsStore);
  private readonly list = this.store.list(NS);

  /** null while loading */
  readonly trips = computed<Trip[] | null>(() => {
    const rows = this.list.rows();
    return (
      rows &&
      rows
        .map((r) => toTrip(r.id, r.data))
        .filter((x) => x.date)
        .sort(byNewest)
    );
  });
  readonly error = this.list.error;
  readonly logists = computed<string[]>(() => {
    const data = this.list.rows()?.find((r) => r.id === LOGISTS_ID)?.data as
      { list?: unknown } | undefined;
    return Array.isArray(data?.list)
      ? data.list.filter((x): x is string => typeof x === 'string' && !!x)
      : [];
  });

  async add(record: Record<string, unknown>): Promise<string> {
    const id = 't' + Date.now().toString(BASE36); /* same id style as the old page */
    await this.store.put(NS, id, { ...record, created: new Date().toISOString() });
    return id;
  }

  /** keeps what the form does not show (CMR files, created …) */
  async update(id: string, patch: Record<string, unknown>): Promise<void> {
    const old = (this.list.rows()?.find((r) => r.id === id)?.data ?? {}) as object;
    await this.store.put(NS, id, { ...old, ...patch });
  }

  remove(x: Trip): Promise<void> {
    return this.store.remove(NS, x.id);
  }

  hasLogist(name: string): boolean {
    const n = name.trim().toLowerCase();
    return this.logists().some((x) => x.toLowerCase() === n);
  }

  saveLogists(list: string[]): Promise<void> {
    return this.store.put(NS, LOGISTS_ID, { list });
  }
}
