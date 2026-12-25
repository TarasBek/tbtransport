/* One of the driver's own loads: the next step, route, contact, documents, payment, rating. Draws only. */
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { NEXT, active } from '../../../lib/loads';
import { type CrewMember } from '../../../core/loads-store';
import { type Load } from '../../../lib/loads.model';
import { Button } from '../../../shared/button/button';
import { FilePick } from '../../../shared/file-pick/file-pick';
import { TbDatePipe } from '../../../shared/pipes/date.pipe';
import { Eur0Pipe, NumPipe } from '../../../shared/pipes/money.pipe';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { LoadFrame } from '../load-frame/load-frame';
import { LoadHead } from '../load-head/load-head';
import { LoadSummary } from '../load-summary/load-summary';
import { StatusTag } from '../load-bits/status-tag';
import { TrustLine } from '../load-bits/trust-line';

export type MineAction =
  | 'step'
  | 'orderOk'
  | 'cancel'
  | 'paid'
  | 'unpaid'
  | 'chat'
  | 'reviews'
  | 'order'
  | 'ecmr'
  | 'invoice'
  | 'history'
  | `rate:${number}`
  | `crew:${string}`;

const DAY = 864e5;
const MAX_STARS = 5;

@Component({
  selector: 'tb-mine-card',
  imports: [
    NgTemplateOutlet,
    Button,
    FilePick,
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
  templateUrl: './mine-card.html',
  styleUrls: ['../load-bits/tag.css', '../load-bits/card.css', './mine-card.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MineCard {
  readonly load = input.required<Load>();
  readonly open = input(false);
  readonly unread = input(0);
  readonly today = input.required<string>();
  /** my fleet's drivers: who drives this load */
  readonly crew = input<CrewMember[]>([]);
  readonly flip = output<void>();
  readonly act = output<MineAction>();
  /** photos or PDFs of the signed CMR */
  readonly pod = output<File[]>();
  protected readonly stars = Array.from({ length: MAX_STARS }, (_, i) => i + 1);
  protected pickCrew(id: string): void {
    this.act.emit(`crew:${id}`);
  }
  protected rate(n: number): void {
    this.act.emit(`rate:${n}`);
  }
  protected readonly next = computed(() => NEXT[this.load().status] ?? null);
  /** before the road: the transport order must be confirmed */
  protected readonly needOrder = computed(
    () => this.load().status === 'taken' && !this.load().order_ok_at,
  );
  protected readonly hasDocs = computed(
    () =>
      ['taken', 'onway', 'loaded', 'delivered'].includes(this.load().status) && !!this.load().other,
  );
  protected readonly crewSel = computed(
    () => !this.load().crew && this.crew().length > 0 && active(this.load()),
  );
  protected readonly pods = computed(() => this.load().pod ?? []);
  protected readonly route = computed(() => {
    const l = this.load(),
      to = l.status === 'loaded';
    const typed = to ? l.info?.tm && l.to_addr : l.info?.fm && l.from_addr;
    const dest = typed
      ? encodeURIComponent(String(typed))
      : to
        ? l.to_lat + ',' + l.to_lng
        : l.from_lat + ',' + l.from_lng;
    return 'https://www.google.com/maps/dir/?api=1&destination=' + dest;
  });
  protected readonly late = computed(() => {
    const l = this.load();
    return !!l.inv && !l.paid_at && l.inv.due < this.today();
  });
  protected readonly lateDays = computed(() => {
    const due = this.load().inv?.due;
    return due ? Math.round((Date.now() - Date.parse(due + 'T12:00:00')) / DAY) : 0;
  });
}
