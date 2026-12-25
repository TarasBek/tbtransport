/* The driver's search and filters: words, distance, date, €/km, body, weight, order; alerts for new loads. */
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import {
  DATES,
  filterCount,
  KMIN,
  NO_FILTERS,
  RADII,
  SORTS,
  type Filters,
} from '../../../lib/loads';
import { type Load } from '../../../lib/loads.model';
import { type Alert } from '../../../core/loads-store';
import { Button } from '../../../shared/button/button';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { BODIES } from '../load-labels';

@Component({
  selector: 'tb-board-filters',
  imports: [Button, TPipe],
  templateUrl: './board-filters.html',
  styleUrl: './board-filters.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BoardFilters {
  readonly filters = input.required<Filters>();
  readonly radius = input(0);
  /** the driver's running load: offer loads back from where it ends */
  readonly back = input<Load | null>(null);
  readonly alerts = input<Alert[] | null>(null);
  readonly changed = output<Filters>();
  readonly radiusChange = output<number>();
  readonly panel = output<boolean>();
  readonly alertAdd = output<void>();
  readonly alertUse = output<Alert>();
  readonly alertDel = output<Alert>();
  protected readonly open = signal(false);
  protected readonly count = computed(() => filterCount(this.filters()));
  protected readonly radii = RADII;
  protected readonly kmins = KMIN;
  protected readonly dates = DATES;
  protected readonly sorts = SORTS;
  protected readonly bodies = BODIES.filter((b) => b !== 'any');

  protected set<K extends keyof Filters>(k: K, v: Filters[K]): void {
    this.changed.emit({ ...this.filters(), [k]: v });
  }
  protected setDate(v: string): void {
    const d = DATES.find((x) => x === v);
    if (d) this.set('date', d);
  }
  protected setSort(v: string): void {
    const s = SORTS.find((x) => x === v);
    if (s) this.set('sort', s);
  }
  protected toggle(): void {
    this.open.update((o) => !o);
    this.panel.emit(this.open());
  }
  protected reset(): void {
    this.changed.emit({ ...NO_FILTERS, q: this.filters().q, back: this.filters().back });
  }
  protected alertText(a: Alert): string[] {
    return [
      a.q ? '«' + a.q + '»' : '',
      a.r ? '≤ ' + a.r + ' km' : '',
      a.kmin ? '≥ ' + Number(a.kmin).toFixed(2) + ' €/km' : '',
      a.wmax ? '≤ ' + a.wmax + ' kg' : '',
    ].filter(Boolean);
  }
}
