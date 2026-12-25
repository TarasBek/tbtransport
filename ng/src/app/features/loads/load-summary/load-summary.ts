/* The short card of a load: route, stops count, unread messages, dates, km, weight, «driver is there». */
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { type Load } from '../../../lib/loads.model';
import { TbDatePipe } from '../../../shared/pipes/date.pipe';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { LoadPrice } from '../load-price/load-price';
import { Arrived } from '../load-bits/arrived';

@Component({
  selector: 'tb-load-summary',
  imports: [TPipe, TbDatePipe, LoadPrice, Arrived],
  templateUrl: './load-summary.html',
  styleUrl: './load-summary.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoadSummary {
  readonly load = input.required<Load>();
  readonly logist = input(false);
  readonly unread = input(0);
  readonly newBids = input(0);
  protected readonly stops = computed(() => this.load().info?.stops?.length ?? 0);
}
