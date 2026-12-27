/* 🐞 Errors of users for the app owner (supabase/errors.sql). The same error is sent once per start of the app.
   Without internet it waits until the connection is back (while the app stays open). */
import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { type AppError, type ErrorReport, deviceOf, reportOf } from '../lib/error-report';
import { Auth } from './auth';
import { SUPABASE } from './supabase';

const WAIT_MAX = 20;

@Injectable({ providedIn: 'root' })
export class ErrorReports {
  private readonly sb = inject(SUPABASE);
  private readonly auth = inject(Auth);
  private readonly win = inject(DOCUMENT).defaultView;
  private readonly ver = inject(Meta).getTag('name="tb-version"')?.content ?? 'dev';
  private readonly sent = new Set<string>();
  private waiting: ErrorReport[] = [];

  constructor() {
    this.win?.addEventListener('online', () => void this.flush());
  }

  add(e: unknown): void {
    const r = reportOf(e, this.win?.location.hash ?? '');
    if (!r || !this.auth.user() || this.sent.has(r.msg + r.page)) return;
    this.sent.add(r.msg + r.page);
    if (this.waiting.length < WAIT_MAX) this.waiting.push(r);
    void this.flush();
  }
  async list(): Promise<AppError[]> {
    const { data, error } = await this.sb.rpc('tb_errors_list');
    if (error) throw error;
    return (data ?? []) as AppError[];
  }
  /** fixed: leaves the list; if it happens again, it comes back */
  async fixed(sig: string): Promise<void> {
    const { error } = await this.sb.rpc('tb_error_fixed', { p_sig: sig });
    if (error) throw error;
  }

  private async flush(): Promise<void> {
    const list = this.waiting;
    this.waiting = [];
    for (const r of list) if (!(await this.send(r))) this.waiting.push(r);
  }
  private async send(r: ErrorReport): Promise<boolean> {
    try {
      const { error } = await this.sb.rpc('tb_error_add', {
        p_msg: r.msg,
        p_page: r.page,
        p_stack: r.stack,
        p_ver: this.ver,
        p_device: deviceOf(this.win?.navigator.userAgent ?? ''),
      });
      return !error;
    } catch {
      return false; /* a report about a failed report would never end */
    }
  }
}
