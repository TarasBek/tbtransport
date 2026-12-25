/* 📡 «Show friends where I am even when the app is closed»: the switch, how often, from how many km. */
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { I18n } from '../../../core/i18n';
import { EVERY_MIN, NEAR_KM } from '../../../lib/convoy';
import { Card } from '../../../shared/card/card';
import { Chips } from '../../../shared/chips/chips';
import { TPipe } from '../../../shared/pipes/t.pipe';

@Component({
  selector: 'tb-bg-card',
  imports: [Card, Chips, TPipe],
  templateUrl: './bg-card.html',
  styleUrl: './bg-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BgCard {
  readonly on = input(false);
  readonly every = input<number>(EVERY_MIN[0]);
  readonly km = input<number>(NEAR_KM[1]);
  readonly switched = output<boolean>();
  readonly changed = output<{ every: number; km: number }>();
  private readonly i18n = inject(I18n);
  protected readonly everyList = EVERY_MIN;
  protected readonly kmList = NEAR_KM;
  protected readonly modes = computed(() => [
    { value: '1', label: this.i18n.t('grp.bg.on') },
    { value: '0', label: this.i18n.t('grp.bg.off') },
  ]);

  protected pickEvery(v: string): void {
    this.changed.emit({ every: Number(v), km: this.km() });
  }
  protected pickKm(v: string): void {
    this.changed.emit({ every: this.every(), km: Number(v) });
  }
}
