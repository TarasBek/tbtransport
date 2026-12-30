/* 📮 Parcels with documents: the server follows the number (Edge Function track-docs) and writes the state to the
   list «sendungen», one row per invoice; the lists of this phone hear of it by themselves. */
import { Injectable, computed, inject } from '@angular/core';
import { environment } from '../../environments/environment';
import { type Parcel } from '../lib/parcel';
import { DocsStore } from './docs-store';
import { SUPABASE } from './supabase';

const NS = 'sendungen';
const KNOWN = ['limit', 'carrier', 'number', 'not_configured'];

@Injectable({ providedIn: 'root' })
export class Tracking {
  private readonly sb = inject(SUPABASE);
  private readonly docs = inject(DocsStore);
  private readonly rows = this.docs.list(NS).rows;
  /** invoice id → its parcel */
  readonly parcels = computed<Record<string, Parcel>>(() =>
    Object.fromEntries((this.rows() ?? []).map((r) => [r.id, r.data as Parcel])),
  );

  /** starts following; → a translation key when it did not work, or null */
  async follow(num: string, bill: string, no: string): Promise<string | null> {
    if (environment.demo) {
      await this.docs.put(NS, bill, { no, num, st: 'InTransit', carrier: 'DHL', delivered: '' });
      return null;
    }
    const { data, error } = await this.sb.functions.invoke<{ parcel: Parcel }>('track-docs', {
      body: { num, bill, no },
    });
    if (error || !data) return 'parcel.err.' + (await reason(error));
    await this.docs.put(NS, bill, data.parcel);
    return null;
  }

  stop(bill: string): Promise<void> {
    return this.docs.remove(NS, bill);
  }
}

/** the function answers {error: «limit»}; without internet there is no answer at all */
async function reason(error: unknown): Promise<string> {
  const res = (error as { context?: unknown } | null)?.context;
  if (!(res instanceof Response)) return 'net';
  const j = (await res.json().catch(() => null)) as { error?: string } | null;
  return j?.error && KNOWN.includes(j.error) ? j.error : 'net';
}
