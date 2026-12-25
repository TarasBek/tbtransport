/* 📤 Sends changes that waited on the phone as soon as there is internet again (old and new app share the queue). */
import { DestroyRef, Injectable, inject } from '@angular/core';
import { Subject } from 'rxjs';
import { Auth } from './auth';
import { isNetworkError } from './errors';
import { OfflineDb, type QueueOp } from './offline-db';
import { SUPABASE } from './supabase';
import { Toasts } from './toasts';

const RETRY_MS = 45_000;

@Injectable({ providedIn: 'root' })
export class DocsQueue {
  private readonly sb = inject(SUPABASE);
  private readonly auth = inject(Auth);
  private readonly offline = inject(OfflineDb);
  private readonly toasts = inject(Toasts);
  /** fires after waiting changes were sent, so lists can reload */
  readonly sent = new Subject<number>();

  constructor() {
    const flush = (): void => void this.flush();
    window.addEventListener('online', flush);
    const timer = setInterval(
      flush,
      RETRY_MS,
    ); /* a safety net when the «online» event never comes */
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('online', flush);
      clearInterval(timer);
    });
  }

  add(userId: string, op: QueueOp): Promise<void> {
    return this.offline.update(userId, (q) => [...q, op]);
  }

  async flush(): Promise<void> {
    const user = this.auth.user();
    if (!user || navigator.onLine === false) return;
    let sent = 0;
    await this.offline.update(user.id, async (q) => {
      for (let i = 0; i < q.length; i++) {
        const error = await this.send(user.id, q[i]);
        if (error && isNetworkError(error)) return q.slice(i);
        if (error) console.error('queued change dropped', q[i], error);
        sent++;
      }
      return [];
    });
    if (sent > 0) {
      this.toasts.show('offline.sent', { n: sent });
      this.sent.next(sent);
    }
  }

  private async send(userId: string, op: QueueOp): Promise<unknown> {
    const at = new Date(op.at).toISOString();
    if (op.t === 'put')
      return (
        await this.sb
          .from('docs')
          .upsert({ user_id: userId, ns: op.ns, id: op.id, data: op.data, updated_at: at })
      ).error;
    if (op.t === 'status')
      return (
        await this.sb.from('status').upsert({ user_id: userId, state: op.state, updated_at: at })
      ).error;
    return (
      await this.sb.from('docs').delete().eq('ns', op.ns).eq('id', op.id).eq('user_id', userId)
    ).error;
  }
}
