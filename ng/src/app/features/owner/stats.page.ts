/* 🛠 App statistics for the owner: users, activity, the path of a user, features, loads, versions, languages, people.
   Other people's money is never shown here. */
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18n } from '../../core/i18n';
import { Owner } from '../../core/owner';
import { away, dayMonth, latestBuild, onlineNow, pct } from '../../lib/owner';
import { type OwnerPerson, type OwnerStats } from '../../lib/owner.model';
import { type Bar, BarChart } from '../../shared/bar-chart/bar-chart';
import { Card } from '../../shared/card/card';
import { TbDatePipe } from '../../shared/pipes/date.pipe';
import { TPipe } from '../../shared/pipes/t.pipe';
import { StatTiles, type Tile } from '../../shared/stat-tiles/stat-tiles';
import { funnel, features, loadRows, dataRows } from './stats-view';

@Component({
  selector: 'tb-owner-stats',
  imports: [RouterLink, Card, BarChart, StatTiles, TPipe, TbDatePipe],
  templateUrl: './stats.page.html',
  styleUrl: './owner.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatsPage {
  private readonly owner = inject(Owner);
  private readonly i18n = inject(I18n);
  protected readonly s = signal<OwnerStats | null>(null);
  protected readonly err = signal('');
  private readonly now = Date.now();

  protected readonly tiles = computed<Tile[]>(() => {
    const t = this.s()?.totals;
    if (!t) return [];
    const tr = (k: string, p?: Record<string, string | number>) => this.i18n.t(k, p);
    return [
      { value: String(t.users), label: tr('own.users') + (t.new7 ? ' · +' + t.new7 : '') },
      { value: String(t.act1), label: tr('own.today') },
      { value: String(t.act7), label: tr('own.week') },
      { value: String(t.act30), label: tr('own.month') },
      { value: pct(t.act1, t.act30) + ' %', label: tr('own.daily') },
    ];
  });
  protected readonly activity = computed<Bar[]>(() =>
    (this.s()?.activity ?? []).map((a) => ({
      label: dayMonth(a.d),
      value: a.users,
      text: this.i18n.t('own.actDay', { u: a.users, e: a.edits }),
    })),
  );
  protected readonly signups = computed<Bar[]>(() =>
    (this.s()?.signups ?? []).map((w) => ({
      label: dayMonth(w.w),
      value: w.n,
      text: String(w.n),
    })),
  );
  protected readonly funnel = computed(() => funnel(this.i18n, this.s()));
  protected readonly features = computed(() => features(this.i18n, this.s()));
  protected readonly loads = computed(() => loadRows(this.i18n, this.s()));
  protected readonly data = computed(() => dataRows(this.i18n, this.s()));
  protected readonly builds = computed<Bar[]>(() => {
    const s = this.s(),
      top = latestBuild(s?.builds);
    return (s?.builds ?? []).map((b) => ({
      label: b.b
        ? '1.' + b.b + (b.b === top ? ' ' + this.i18n.t('own.newest') : '')
        : this.i18n.t('own.noApk'),
      value: b.n,
      text: String(b.n),
    }));
  });
  protected readonly langs = computed<Bar[]>(() =>
    (this.s()?.langs ?? []).map((x) => ({ label: x.l, value: x.n, text: String(x.n) })),
  );
  protected readonly top = computed(() => latestBuild(this.s()?.builds));

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.err.set('');
    try {
      this.s.set(await this.owner.stats());
    } catch (e) {
      this.err.set(
        /not allowed/.test(String((e as { message?: string })?.message))
          ? 'own.onlyOwner'
          : 'own.fail',
      );
    }
  }
  protected online(p: OwnerPerson): boolean {
    return onlineNow(p, this.now);
  }
  protected away(p: OwnerPerson): boolean {
    return away(p, this.now);
  }
}
