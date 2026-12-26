/* 👀 A driver's status as the logists see it (the public link ?s=code or ?u=id): read through the database
   functions get_status_by_token / get_status, which give only the status, nothing else of the account. */
import { Injectable, inject } from '@angular/core';
import { toStatus, type StatusState } from '../lib/status';
import { SUPABASE } from './supabase';

@Injectable({ providedIn: 'root' })
export class PublicStatus {
  private readonly sb = inject(SUPABASE);

  /** null when the link is wrong or was replaced by a new one */
  async read(token: string, uid: string): Promise<StatusState | null> {
    const call = token
      ? this.sb.rpc('get_status_by_token', { t: token })
      : this.sb.rpc('get_status', { u: uid });
    const { data, error } = await call;
    if (error) throw error;
    return data ? toStatus(data) : null;
  }
}
