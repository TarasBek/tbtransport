/* The price of a load and €/km; «your price» when the dispatcher left it open. */
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { type Load } from '../../../lib/loads.model';
import { Eur0Pipe, NumPipe } from '../../../shared/pipes/money.pipe';
import { TPipe } from '../../../shared/pipes/t.pipe';

@Component({
  selector: 'tb-load-price',
  imports: [Eur0Pipe, NumPipe, TPipe],
  template: `
    @if (price(); as p) {
      <b>{{ p | eur0 }}</b>
      @if (load().km; as km) {
        <small>{{ p / km | num: 2 }} €/km</small>
      }
    } @else if (!logist() && !load().crew) {
      <small>{{ 'loads.yourPrice' | t }}</small>
    }
  `,
  styleUrl: './load-price.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoadPrice {
  readonly load = input.required<Load>();
  readonly logist = input(false);
  protected readonly price = computed(() => Number(this.load().agreed || this.load().price) || 0);
}
