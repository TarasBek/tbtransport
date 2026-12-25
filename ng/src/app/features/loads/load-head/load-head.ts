/* The whole route of a load: both ends with dates, stops, km, cargo, payment term, what the vehicle needs.
   Exact addresses only once the load is agreed (or for the dispatcher who made it). */
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { cargoLine } from '../../../lib/loads';
import { type Load } from '../../../lib/loads.model';
import { I18n } from '../../../core/i18n';
import { TbDatePipe } from '../../../shared/pipes/date.pipe';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { bodyKey, packKey, reqKey } from '../load-labels';
import { LoadPrice } from '../load-price/load-price';

@Component({
  selector: 'tb-load-head',
  imports: [TPipe, TbDatePipe, LoadPrice],
  templateUrl: './load-head.html',
  styleUrl: './load-head.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoadHead {
  readonly load = input.required<Load>();
  readonly logist = input(false);
  private readonly i18n = inject(I18n);
  protected readonly own = computed(() => {
    const l = this.load();
    return !l.other || this.logist() || l.status !== 'open';
  });
  protected readonly stops = computed(() => this.load().info?.stops ?? []);
  protected readonly cargo = computed(() => {
    const l = this.load();
    return cargoLine(l, this.i18n.t(packKey(l.info?.pack)));
  });
  /** body, temperature and requirements as small chips */
  protected readonly chips = computed(() => {
    const i = this.load().info ?? {},
      b = bodyKey(i.body);
    return [
      ...(b ? ['🚐 ' + this.i18n.t(b)] : []),
      ...(i.temp ? ['❄️ ' + i.temp] : []),
      ...(i.req ?? [])
        .map(reqKey)
        .filter((k): k is string => !!k)
        .map((k) => this.i18n.t(k)),
    ];
  });
  protected readonly approx = computed(() => !!(this.load().info?.fm || this.load().info?.tm));

  /** the typed address when it differs from the town, for the side that may see it */
  protected addr(k: 'from' | 'to'): string {
    const l = this.load(),
      a = k === 'from' ? l.from_addr : l.to_addr,
      label = k === 'from' ? l.from_label : l.to_label;
    return this.own() && a && a !== label ? a : '';
  }
  protected stopAddr(j: number): string {
    const a = this.load().stops_addr?.[j];
    return this.own() && a && a !== this.stops()[j]?.label ? a : '';
  }
}
