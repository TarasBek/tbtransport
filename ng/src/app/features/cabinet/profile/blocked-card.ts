/* 🚫 The people I blocked, each with «Unblock». Not shown while there is nobody. */
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Blocks, type BlockedPerson } from '../../../core/blocks';
import { Toasts } from '../../../core/toasts';
import { Button } from '../../../shared/button/button';
import { Card } from '../../../shared/card/card';
import { TPipe } from '../../../shared/pipes/t.pipe';

@Component({
  selector: 'tb-blocked-card',
  imports: [Button, Card, TPipe],
  template: `
    @if (people().length) {
      <tb-card [heading]="'blk.list' | t">
        @for (p of people(); track p.id) {
          <p class="p">
            <span>{{ p.name }}</span>
            <tb-button small kind="ghost" (pressed)="unblock(p)">{{ 'blk.undo' | t }}</tb-button>
          </p>
        }
      </tb-card>
    }
  `,
  styles: `
    .p {
      display: flex;
      align-items: center;
      gap: var(--sp-2);
      margin: 0 0 var(--sp-2);
    }
    .p span {
      flex: 1;
      overflow-wrap: anywhere;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BlockedCard {
  private readonly blocks = inject(Blocks);
  private readonly toasts = inject(Toasts);
  protected readonly people = signal<BlockedPerson[]>([]);

  constructor() {
    void this.load();
  }
  private async load(): Promise<void> {
    this.people.set(await this.blocks.list().catch(() => [])); /* no signal: nothing to show */
  }
  protected async unblock(p: BlockedPerson): Promise<void> {
    try {
      await this.blocks.unblock(p.id);
      this.toasts.show('blk.undone');
    } catch {
      this.toasts.show('loads.err.other');
    }
    await this.load();
  }
}
