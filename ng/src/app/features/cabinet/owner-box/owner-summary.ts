/* 👑 What the owner's corner of the Cabinet shows: app users today, open ideas, errors, firms waiting for a check.
   Kept between visits of the Cabinet and asked again after a few minutes. Others see nothing. */
import { Injectable, inject, signal } from '@angular/core';
import { ErrorReports } from '../../../core/error-reports';
import { Owner } from '../../../core/owner';
import { waiting } from '../../../lib/owner';

/** the numbers are asked again only after this long */
const FRESH_MS = 120_000;

@Injectable({ providedIn: 'root' })
export class OwnerSummary {
  private readonly owner = inject(Owner);
  private readonly reports = inject(ErrorReports);
  readonly on = signal(false);
  readonly users = signal<{ users: number; act1: number } | null>(null);
  readonly ideas = signal(0);
  readonly firms = signal(0);
  readonly errors = signal(0);

  private at = 0;

  async load(): Promise<void> {
    if (Date.now() - this.at < FRESH_MS) return;
    this.at = Date.now();
    if (!(await this.owner.isOwner().catch(() => false))) return;
    this.on.set(true);
    const [s, n, f, e] = await Promise.all([
      this.owner.stats().catch(() => null),
      this.owner.openIdeas().catch(() => 0),
      this.owner.firms().catch(() => []),
      this.reports.list().catch(() => []),
    ]);
    if (s) this.users.set({ users: s.totals.users, act1: s.totals.act1 });
    this.ideas.set(n);
    this.errors.set(e.length);
    this.firms.set(f.filter(waiting).length);
  }
}
