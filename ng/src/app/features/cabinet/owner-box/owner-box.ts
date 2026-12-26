/* 👑 The owner's corner of the Cabinet: app statistics, ideas from users, firm checks (with counts). Hidden for others. */
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Owner } from '../../../core/owner';
import { waiting } from '../../../lib/owner';
import { Card } from '../../../shared/card/card';
import { TPipe } from '../../../shared/pipes/t.pipe';

@Component({
  selector: 'tb-owner-box',
  imports: [RouterLink, Card, TPipe],
  templateUrl: './owner-box.html',
  styleUrl: '../home/cabinet.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OwnerBox {
  private readonly owner = inject(Owner);
  protected readonly on = signal(false);
  protected readonly users = signal<{ users: number; act1: number } | null>(null);
  protected readonly ideas = signal(0);
  protected readonly firms = signal(0);

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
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
