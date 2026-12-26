/* One of the dispatcher's loads: drivers' offers (choose, refuse, counter offer), the driver on the road,
   documents and payment, cancel / copy / history. Draws only; the page acts. */
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { active, trustParts } from '../../../../lib/loads';
import { type Bid, type Load } from '../../../../lib/loads.model';
import { Button } from '../../../../shared/button/button';
import { TbDatePipe } from '../../../../shared/pipes/date.pipe';
import { Eur0Pipe, NumPipe } from '../../../../shared/pipes/money.pipe';
import { TPipe } from '../../../../shared/pipes/t.pipe';
import { LoadFrame } from '../../load-frame/load-frame';
import { LoadHead } from '../../load-head/load-head';
import { LoadSummary } from '../../load-summary/load-summary';
import { StatusTag } from '../../load-bits/status-tag';
import { TrustLine } from '../../load-bits/trust-line';

export type LgAct =
  | 'accept'
  | 'refuse'
  | 'counter'
  | 'star'
  | 'chat'
  | 'reviews'
  | 'share'
  | 'cancel'
  | 'again'
  | 'history'
  | 'order'
  | 'ecmr'
  | 'invoice'
  | 'paySent'
  | 'unstar';
export interface LgEvent {
  a: LgAct;
  bid?: Bid;
  /** the driver the action is about */
  driver?: string;
}

@Component({
  selector: 'tb-lg-card',
  imports: [
    NgTemplateOutlet,
    Button,
    TbDatePipe,
    Eur0Pipe,
    NumPipe,
    TPipe,
    LoadFrame,
    LoadHead,
    LoadSummary,
    StatusTag,
    TrustLine,
  ],
  templateUrl: './lg-card.html',
  styleUrls: ['../../load-bits/tag.css', '../../load-bits/card.css', './lg-card.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LgCard {
  readonly load = input.required<Load>();
  readonly open = input(false);
  readonly today = input.required<string>();
  /** parts the driver changed since the last look */
  readonly changed = input<readonly string[]>([]);
  /** unread messages: per driver */
  readonly unread = input<(driver?: string) => number>(() => 0);
  readonly partner = input<(id: string) => boolean>(() => false);
  readonly flip = output<void>();
  readonly act = output<LgEvent>();
  protected readonly bids = computed(() => this.load().bids ?? []);
  protected readonly tracked = computed(() =>
    ['taken', 'onway', 'loaded', 'delivered'].includes(this.load().status),
  );
  protected readonly running = computed(() => active(this.load()));
  protected readonly openish = computed(() => this.load().status === 'open' || active(this.load()));
  protected readonly canCancel = computed(() =>
    ['open', 'taken', 'onway'].includes(this.load().status),
  );
  protected readonly where = computed(() => {
    const l = this.load();
    return l.pos_at
      ? 'https://www.google.com/maps/search/?api=1&query=' + l.pos_lat + ',' + l.pos_lng
      : '';
  });
  protected readonly late = computed(() => {
    const l = this.load();
    return !!l.inv && !l.paid_at && l.inv.due < this.today();
  });
  protected readonly trust = trustParts;

  protected emit(a: LgAct, bid?: Bid, driver?: string): void {
    this.act.emit({ a, bid, driver: driver ?? bid?.driver });
  }
}
