/* 📈 Analytics: earned, spent and profit for a cadence, month, quarter, year or own dates; 12 months chart; costs per
   category; clients; unpaid trips; cabotage in the last 7 days. */
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DocsStore } from '../../../core/docs-store';
import { I18n } from '../../../core/i18n';
import { MeService } from '../../../core/me';
import { analyticsData, byKey, cabotage, months12, sum } from '../../../lib/analytics';
import { daysBetween } from '../../../lib/cadence';
import { todayIso } from '../../../lib/dates';
import { formatEur0, formatNum } from '../../../lib/money';
import { BarChart, type Bar } from '../../../shared/bar-chart/bar-chart';
import { Card } from '../../../shared/card/card';
import { TbDatePipe } from '../../../shared/pipes/date.pipe';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { change } from '../period/labels';
import { createPeriod } from '../period/period';
import { PeriodBar } from '../period/period-bar';

const TOP_CLIENTS = 6;
const CABOTAGE_LIMIT = 3;

@Component({
  selector: 'tb-analytics-page',
  templateUrl: './analytics.page.html',
  styleUrl: './analytics.page.css',
  imports: [RouterLink, Card, PeriodBar, BarChart, TPipe, TbDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnalyticsPage {
  private readonly i18n = inject(I18n);
  private readonly me = inject(MeService).me;
  private readonly trips = inject(DocsStore).list('fahrtenbuch');
  private readonly exps = inject(DocsStore).list('ausgaben');
  /** «?c=<id>» opens that cadence */
  protected readonly period = createPeriod(inject(ActivatedRoute).snapshot.queryParamMap.get('c'));
  protected readonly limit = CABOTAGE_LIMIT;

  private readonly data = computed(() =>
    analyticsData(this.trips.rows() ?? [], this.exps.rows() ?? []),
  );
  private readonly r = this.period.range;
  protected readonly s = computed(() => sum(this.data(), this.r().a, this.r().b));
  private readonly p = computed(() => {
    const x = this.period.before();
    return x ? sum(this.data(), x.a, x.b) : sum({ trips: [], exps: [] }, '', '');
  });
  protected readonly kpi = computed(() => {
    const s = this.s(),
      p = this.p(),
      eur = this.eur;
    return {
      profit: eur(s.profit),
      good: s.profit >= 0,
      margin: s.earn > 0 ? Math.round((s.profit / s.earn) * 100) : null,
      earn: eur(s.earn),
      cost: eur(s.cost),
      dProfit: change(s.profit, p.profit),
      dEarn: change(s.earn, p.earn),
      dCost: change(s.cost, p.cost, true),
    };
  });
  protected readonly lines = computed(() => {
    const s = this.s(),
      eur = this.eur,
      eur2 = (n: number): string => formatNum(n, 2, this.i18n.locale) + ' €',
      t = this.i18n.t.bind(this.i18n);
    const out: [string, string][] = [
      [t('trips.sum.trips'), String(s.trips.length)],
      [t('ana.km'), formatNum(Math.round(s.km), 0, this.i18n.locale) + ' km'],
    ];
    if (this.period.mode() === 'k') {
      const n = daysBetween(this.r().a, this.r().b);
      out.unshift([t('cad.days'), String(n)]);
      out.push([t('cad.perDay'), eur(s.profit / n)]);
    }
    if (s.trips.length) out.push([t('ana.avgTrip'), eur(s.earn / s.trips.length)]);
    if (s.km)
      out.push(
        [t('ana.earnKm'), eur2(s.earn / s.km)],
        [t('ana.costKm'), eur2(s.cost / s.km)],
        [t('ana.profitKm'), eur2(s.profit / s.km)],
      );
    if (s.diesel)
      out.push([
        t('cat.Diesel'),
        eur(s.diesel) + (s.liters ? ' · ' + Math.round(s.liters) + ' l' : ''),
      ]);
    if (s.liters && s.km)
      out.push([
        t('ana.consumption'),
        formatNum((s.liters / s.km) * 100, 1, this.i18n.locale) + ' l/100 km',
      ]);
    out.push([t('ana.vatBack'), eur2(s.back)]);
    return out;
  });
  protected readonly chart = computed(() => {
    const m = months12(this.data(), this.r().b),
      top = Math.max(1, ...m.map((x) => Math.max(x.earn, x.cost)));
    const wd = new Intl.DateTimeFormat(this.i18n.locale, { month: 'short' });
    return m.map((x) => ({
      ...x,
      label: wd.format(new Date(x.y, x.m, 1)),
      e: x.earn / top,
      c: x.cost / top,
      tip: this.eur(x.earn) + ' / ' + this.eur(x.cost),
    }));
  });
  protected readonly cats = computed<Bar[]>(() =>
    byKey(
      this.s().exps,
      (r) => r.cat,
      (r) => r.cost,
    ).map(([c, v]) => ({ label: this.i18n.t('cat.' + c), value: v, text: this.eur(v) })),
  );
  protected readonly clients = computed<Bar[]>(() =>
    byKey(
      this.s().trips,
      (r) => r.client || this.i18n.t('ana.noClient'),
      (r) => r.price,
    )
      .slice(0, TOP_CLIENTS)
      .map(([c, v, n]) => ({ label: c + ' · ' + n, value: v, text: this.eur(v) })),
  );
  protected readonly unpaid = computed(() => {
    const L = this.data().trips.filter((r) => !r.paid && r.price);
    return {
      total: this.eur(L.reduce((x, r) => x + r.price, 0)),
      n: L.length,
      by: byKey(
        L,
        (r) => r.client || this.i18n.t('ana.noClient'),
        (r) => r.price,
      ).map(([c, v, n]) => [c, this.eur(v), n] as const),
    };
  });
  protected readonly cabo = computed(() => {
    const me = this.me(),
      home = (me?.vat ?? '').slice(0, 2) || me?.firm?.country || 'AT';
    return cabotage(this.data(), /^[A-Z]{2}$/.test(home) ? home : 'AT', todayIso());
  });
  protected readonly empty = computed(() => !this.s().trips.length && !this.s().exps.length);
  protected readonly eur = (n: number): string =>
    (n < 0 ? '−' : '') + formatEur0(Math.abs(n), this.i18n.locale);

  constructor() {
    inject(MeService)
      .load()
      .catch(() => null);
  }
}
