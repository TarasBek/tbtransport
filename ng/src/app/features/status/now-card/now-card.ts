/* The main status: free / soon / busy, where now, where and when free, extra load, the note for logists. */
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { I18n } from '../../../core/i18n';
import { type StatusState } from '../../../lib/status';
import { Card } from '../../../shared/card/card';
import { Chips, type Chip } from '../../../shared/chips/chips';
import { Field } from '../../../shared/field/field';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { AddlPick } from '../addl-pick/addl-pick';
import { TownField } from '../../../shared/town-field/town-field';

@Component({
  selector: 'tb-now-card',
  templateUrl: './now-card.html',
  styleUrl: './now-card.css',
  imports: [Card, Chips, Field, TPipe, AddlPick, TownField],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NowCard {
  private readonly i18n = inject(I18n);
  readonly d = input.required<StatusState>();
  readonly changed = output<Partial<StatusState>>();
  protected readonly lights = computed<Chip[]>(() =>
    (['free', 'soon', 'busy'] as const).map((v) => ({
      value: v,
      label: this.i18n.t('status.light.' + v),
    })),
  );

  protected light(v: string): void {
    const d = this.d(),
      status = v as StatusState['status'];
    this.changed.emit(
      status === 'free' && !d.freeCity ? { status, freeCity: d.currentLocation } : { status },
    );
  }
}
