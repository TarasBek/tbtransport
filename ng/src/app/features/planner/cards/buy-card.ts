/* 🎫 Buy before the trip: vignettes and Austrian Streckenmaut still to buy, with the official shops. */
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { formatEur } from '../../../lib/money';
import { flag } from '../../../lib/planner/countries';
import { type Plan } from '../../../lib/planner/model';
import { itemName, vigLabel } from '../../../lib/planner/notes';
import { coveredBy, detOf } from '../../../lib/planner/plan';
import { pickVig, price, tripDays } from '../../../lib/planner/prices';
import { BUY, SPBUY } from '../../../lib/planner/tariffs';
import { Fold } from '../../../shared/fold/fold';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { PlannerState } from '../planner-state';
import { PlannerText } from '../planner-text';

@Component({
  selector: 'tb-pl-buy',
  imports: [Fold, TPipe],
  templateUrl: './buy-card.html',
  styleUrl: '../planner.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BuyCard {
  private readonly st = inject(PlannerState);
  private readonly f = inject(PlannerText).f;
  protected readonly rows = computed(() => {
    const p = this.st.plan() as Plan,
      f = this.f;
    return p.route.items
      .filter(
        (it) =>
          !detOf(p, it) &&
          !coveredBy(p, it) &&
          !(it.kind === 'vig' && p.cfg.own[it.cc]) &&
          (it.kind === 'vig' || (it.kind === 'sp' && it.cc === 'AT')),
      )
      .map((it) => {
        const b = it.kind === 'vig' ? BUY[it.cc] : it.sp ? SPBUY[it.sp.id] : undefined,
          v = it.kind === 'vig' ? pickVig(p.cfg, it.cc, tripDays(p), p.now) : null;
        return b
          ? {
              id: it.id,
              url: b[0],
              name: flag(it.cc) + ' ' + itemName(f, it) + (v ? ' · ' + vigLabel(f, v.days) : ''),
              eur: price(p, it),
            }
          : null;
      })
      .filter((r) => !!r);
  });
  protected readonly heading = computed(() =>
    this.f.t('pl.buyCard', {
      eur: formatEur(
        this.rows().reduce((s, r) => s + r.eur, 0),
        this.f.locale,
      ),
    }),
  );
  protected eur(v: number): string {
    return formatEur(v, this.f.locale);
  }
}
