/* One open load on the driver's board: short or whole, the price, «Take», «Your price», «No». Draws only. */
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { type Load } from '../../../lib/loads.model';
import { Button } from '../../../shared/button/button';
import { Eur0Pipe, NumPipe } from '../../../shared/pipes/money.pipe';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { LoadFrame } from '../load-frame/load-frame';
import { LoadHead } from '../load-head/load-head';
import { LoadSummary } from '../load-summary/load-summary';
import { TrustLine } from '../load-bits/trust-line';

export type BoardAction =
  'take' | 'bid' | 'no' | 'cok' | 'unbid' | 'reviews' | 'net' | 'chat' | 'report' | 'block';

@Component({
  selector: 'tb-board-card',
  imports: [
    NgTemplateOutlet,
    Button,
    Eur0Pipe,
    NumPipe,
    TPipe,
    LoadFrame,
    LoadHead,
    LoadSummary,
    TrustLine,
  ],
  templateUrl: './board-card.html',
  styleUrls: ['../load-bits/tag.css', '../load-bits/card.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BoardCard {
  readonly load = input.required<Load>();
  /** km to the loading place */
  readonly dist = input<number | null>(null);
  /** what is left after diesel and tolls */
  readonly net = input<number | null>(null);
  readonly open = input(false);
  readonly unread = input(0);
  readonly flip = output<void>();
  readonly act = output<BoardAction>();
  protected readonly canTake = computed(() => {
    const l = this.load();
    return !!l.price && Number(l.my_bid) !== Number(l.price);
  });
  protected readonly stars = computed(() => this.load().stars);
}
