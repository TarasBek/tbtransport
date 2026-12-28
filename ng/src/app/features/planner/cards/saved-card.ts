/* ⭐ Saved routes: open one without calculating again; ✕ asks «delete?» first. */
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  output,
  signal,
} from '@angular/core';
import { type Saved } from '../../../lib/planner/pack';
import { Card } from '../../../shared/card/card';
import { TbDatePipe } from '../../../shared/pipes/date.pipe';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { PlannerSaved } from '../planner-saved';

const ARM_MS = 4000;

@Component({
  selector: 'tb-pl-saved',
  imports: [Card, TPipe, TbDatePipe],
  templateUrl: './saved-card.html',
  styleUrl: './saved-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SavedCard {
  protected readonly sv = inject(PlannerSaved);
  readonly opened = output<void>();
  /** the row whose ✕ was tapped once */
  protected readonly armed = signal<string | null>(null);
  protected readonly err = signal('');
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected async open(x: Saved): Promise<void> {
    if (await this.sv.open(x)) {
      this.err.set('');
      this.opened.emit();
    } else this.err.set('pl.sv.openFail');
  }
  protected arm(id: string): void {
    this.armed.set(id);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.armed.set(null), ARM_MS);
  }
  protected async del(id: string): Promise<void> {
    this.armed.set(null);
    try {
      await this.sv.remove(id);
    } catch {
      this.err.set('pl.sv.delFail');
    }
  }
}
