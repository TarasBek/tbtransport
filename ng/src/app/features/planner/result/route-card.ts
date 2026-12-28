/* 🗺 Route result: map, km / time / tolls / diesel, the choice note, countries outside the EU, verdicts, Google Maps. */
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { formatEur } from '../../../lib/money';
import { endCC } from '../../../lib/planner/calc';
import { flag, NONEU } from '../../../lib/planner/countries';
import { mapView } from '../../../lib/planner/map';
import { country, fdur, noteText } from '../../../lib/planner/notes';
import { type Plan } from '../../../lib/planner/model';
import { totals } from '../../../lib/planner/plan';
import { Card } from '../../../shared/card/card';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { StatTiles } from '../../../shared/stat-tiles/stat-tiles';
import { PlannerState } from '../planner-state';
import { PlannerText } from '../planner-text';
import { GmLinks } from './gm-links';
import { RouteOptions } from './options';
import { RouteMap } from './route-map';
import { mapTips, tiles } from './view';

@Component({
  selector: 'tb-pl-route',
  imports: [Card, TPipe, StatTiles, RouteMap, RouteOptions, GmLinks],
  templateUrl: './route-card.html',
  styleUrl: '../planner.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RouteCard {
  protected readonly st = inject(PlannerState);
  private readonly f = inject(PlannerText).f;
  protected readonly p = computed(() => this.st.plan() as Plan);
  protected readonly t = computed(() => totals(this.p()));
  protected readonly view = computed(() => mapView(this.p()));
  protected readonly tips = computed(() => mapTips(this.f, this.p()));
  protected readonly tiles = computed(() => tiles(this.f, this.p(), this.t()));
  protected readonly note = computed(() => {
    const n = this.st.note();
    return n ? noteText(this.f, n) : '';
  });
  /** countries outside the EU customs union the route crosses in transit */
  protected readonly transit = computed(() => {
    const R = this.p().route,
      ends = endCC(R, this.st.via()),
      no = this.st.noCC();
    return [...new Set(R.countries.map((c) => c.cc))].filter(
      (cc) => NONEU[cc] && !ends.has(cc) && !no[cc],
    );
  });
  protected readonly avoiding = computed(() =>
    Object.keys(this.st.noCC()).filter((k) => this.st.noCC()[k]),
  );
  protected readonly failed = computed(() => this.p().route.avoidFail ?? []);
  protected readonly saving = computed(() => {
    const t = this.t();
    if (t.base - t.tot <= 0) return null;
    const d = t.dDiesel;
    return {
      ok: t.saved >= 0,
      sum: formatEur(Math.abs(t.saved), this.f.locale),
      tolls: formatEur(t.base - t.tot, this.f.locale),
      diesel: (d >= 0 ? '+' : '−') + formatEur(Math.abs(d), this.f.locale),
      time: (t.dMin >= 0 ? '+' : '') + fdur(this.f, t.dMin),
    };
  });

  protected cc(code: string): string {
    return flag(code) + ' ' + country(this.f, code);
  }
  protected ccList(list: string[]): string {
    return list.map((c) => this.cc(c)).join(', ');
  }
}
