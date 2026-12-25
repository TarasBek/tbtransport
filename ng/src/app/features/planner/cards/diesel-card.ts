/* ⛽ Diesel by country: km, litres, price per litre and cost in each country; where filling up is cheapest. */
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { formatEur } from '../../../lib/money';
import { DP_DATE, flag } from '../../../lib/planner/countries';
import { type Plan } from '../../../lib/planner/model';
import { country, n1 } from '../../../lib/planner/notes';
import { dAuto, dEst, dieselByCountry, fuelTip } from '../../../lib/planner/plan';
import { Card } from '../../../shared/card/card';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { PlannerState } from '../planner-state';
import { PlannerText } from '../planner-text';

const TIP_LITRES = 50;

@Component({
  selector: 'tb-pl-diesel',
  imports: [Card, TPipe],
  templateUrl: './diesel-card.html',
  styleUrl: './diesel-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DieselCard {
  private readonly st = inject(PlannerState);
  private readonly f = inject(PlannerText).f;
  private readonly p = computed(() => this.st.plan() as Plan);
  private readonly data = computed(() => dieselByCountry(this.p()));
  protected readonly rows = computed(() => {
    const f = this.f;
    return this.data().map((r) => ({
      cc: r.cc,
      name: r.cc ? flag(r.cc) + ' ' + country(f, r.cc) : f.t('pl.route'),
      km: f.t('pl.kmV', { km: Math.round(r.km) }),
      l: f.t('pl.litres', { l: n1(f, r.l) }),
      p: f.t('pl.perL', { eur: formatEur(r.p, f.locale) }) + (dEst(this.p(), r.cc) ? ' ≈' : ''),
      eur: formatEur(r.eur, f.locale),
    }));
  });
  protected readonly heading = computed(() =>
    this.f.t('pl.dieselCard', {
      eur: formatEur(
        this.data().reduce((s, r) => s + r.eur, 0),
        this.f.locale,
      ),
    }),
  );
  protected readonly tip = computed(() => {
    const t = fuelTip(this.p(), this.data()),
      f = this.f;
    if (!t) return '';
    return f.t('pl.fuelTip', {
      best: flag(t.best.cc) + ' ' + country(f, t.best.cc),
      bp: formatEur(t.best.p, f.locale),
      worst: flag(t.worst.cc) + ' ' + country(f, t.worst.cc),
      wp: formatEur(t.worst.p, f.locale),
      diff: formatEur((t.worst.p - t.best.p) * TIP_LITRES, f.locale),
    });
  });
  protected readonly foot = computed(() => {
    const p = this.p(),
      f = this.f,
      use = f.t('pl.dieselUse', { l: String(p.cfg.l100).replace('.', ',') });
    return (
      (dAuto(p)
        ? f.t('pl.dieselAuto', { date: DP_DATE })
        : f.t('pl.dieselFix', { eur: formatEur(p.cfg.diesel || 0, f.locale) })) +
      ' ' +
      use
    );
  });
}
