/* 👑 What the owner's corner of the Cabinet shows: app users today, open ideas, firms waiting for a check.
   Loaded once per visit of the Cabinet (provided by the Cabinet page). Others see nothing. */
import { Injectable, inject, signal } from '@angular/core';
import { Owner } from '../../../core/owner';
import { waiting } from '../../../lib/owner';

@Injectable()
export class OwnerSummary {
  private readonly owner = inject(Owner);
  readonly on = signal(false);
  readonly users = signal<{ users: number; act1: number } | null>(null);
  readonly ideas = signal(0);
  readonly firms = signal(0);

  async load(): Promise<void> {
    if (!(await this.owner.isOwner().catch(() => false))) return;
    this.on.set(true);
    const [s, n, f] = await Promise.all([
      this.owner.stats().catch(() => null),
      this.owner.openIdeas().catch(() => 0),
      this.owner.firms().catch(() => []),
    ]);
    if (s) this.users.set({ users: s.totals.users, act1: s.totals.act1 });
    this.ideas.set(n);
    this.firms.set(f.filter(waiting).length);
  }
}
