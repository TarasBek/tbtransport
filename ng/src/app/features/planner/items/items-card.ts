/* 💶 Vignettes, toll roads, tunnels: per country paid / detour, and every paid stretch. */
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { formatEur } from '../../../lib/money';
import { flag } from '../../../lib/planner/countries';
import { type Item, type Plan, isDet } from '../../../lib/planner/model';
import { country } from '../../../lib/planner/notes';
import { totals } from '../../../lib/planner/plan';
import { Card } from '../../../shared/card/card';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { PlannerCfg } from '../planner-cfg';
import { PlannerState } from '../planner-state';
import { PlannerText } from '../planner-text';
import { ItemRow } from './item-row';
import { itemView } from './view';

@Component({
  selector: 'tb-pl-items',
  imports: [Card, TPipe, ItemRow],
  templateUrl: './items-card.html',
  styleUrl: '../planner.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ItemsCard {
  protected readonly st = inject(PlannerState);
  private readonly cfg = inject(PlannerCfg);
  private readonly f = inject(PlannerText).f;
  private readonly p = computed(() => this.st.plan() as Plan);
  protected readonly heading = computed(() =>
    this.f.t('pl.itemsCard', { eur: formatEur(totals(this.p()).tot, this.f.locale) }),
  );
  protected readonly rows = computed(() =>
    this.p().route.items.map((it) => ({ it, v: itemView(this.f, this.p(), it) })),
  );
  /** a chip per country: are its paid roads driven or avoided */
  protected readonly countries = computed(() => {
    const p = this.p(),
      seen = [...new Set(p.route.items.map((it) => it.cc))];
    return seen.map((cc) => {
      const its = p.route.items.filter((it) => it.cc === cc);
      const pend = its.some((it) => 'pending' in (p.det[it.id] ?? {}));
      const paid = its.some((it) => !(p.avoid[it.id] && isDet(p.det[it.id])));
      return { cc, pend, paid, name: flag(cc) + ' ' + country(this.f, cc) };
    });
  });

  protected own(cc: string, on: boolean): void {
    this.cfg.patch({ own: { ...this.cfg.cfg().own, [cc]: on } });
  }
  protected flip(it: Item): void {
    void this.st.toggle(it);
  }
}
