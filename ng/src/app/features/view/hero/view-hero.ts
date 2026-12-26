/* The top card of the logists' page: free / on the road / not available, where, until when, how far the trip is. */
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { I18n } from '../../../core/i18n';
import { type City } from '../../../lib/cities';
import { dayTime, timeAgo } from '../../../lib/dates';
import { type Effective, type StatusState } from '../../../lib/status';
import { isStale, progress, roadOf } from '../../../lib/status-view';
import { TbDatePipe } from '../../../shared/pipes/date.pipe';
import { TPipe } from '../../../shared/pipes/t.pipe';

const MIN_MS = 60_000;
const MIN_H = 60;
const PERCENT = 100;

@Component({
  selector: 'tb-view-hero',
  templateUrl: './view-hero.html',
  styleUrls: ['../view.css', './view-hero.css'],
  imports: [TPipe, TbDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ViewHero {
  private readonly i18n = inject(I18n);
  readonly state = input.required<StatusState>();
  readonly eff = input.required<Effective>();
  readonly now = input.required<number>();
  readonly towns = input<readonly City[]>([]);

  protected readonly stale = computed(() => isStale(this.eff(), this.state(), this.now()));
  protected readonly ago = computed(() =>
    timeAgo(this.state().updated, this.now(), this.i18n.locale),
  );
  protected readonly onRoad = computed(() => !['free', 'off'].includes(this.eff().status));
  protected readonly trip = computed(() => (this.onRoad() ? (this.eff().trip ?? null) : null));
  protected readonly prog = computed(() => {
    const t = this.trip();
    return t ? progress(t, this.now(), roadOf(this.state(), t.from, t.to), this.towns()) : null;
  });
  protected readonly percent = computed(() => Math.round((this.prog()?.share ?? 0) * PERCENT));
  protected readonly extra = computed(() => this.onRoad() && this.eff().addl);

  protected when(d: Date | null): string {
    return d ? dayTime(d, this.i18n.locale) : '';
  }
  protected duration(ms: number): string {
    const m = Math.max(0, Math.round(ms / MIN_MS)),
      h = Math.floor(m / MIN_H);
    return (
      (h ? h + ' ' + this.i18n.t('pub.hU') + ' ' : '') + (m % MIN_H) + ' ' + this.i18n.t('pub.mU')
    );
  }
}
