/* 🛣 The roads to choose from: km, time, tolls + diesel; one tap switches the whole result to that road. */
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { formatEur } from '../../../lib/money';
import { MODES } from '../../../lib/planner/calc';
import { BY } from '../../../lib/planner/choose';
import { fdur } from '../../../lib/planner/notes';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { PlannerState } from '../planner-state';
import { PlannerText } from '../planner-text';

@Component({
  selector: 'tb-pl-options',
  imports: [TPipe],
  templateUrl: './options.html',
  styleUrl: './options.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RouteOptions {
  protected readonly st = inject(PlannerState);
  private readonly f = inject(PlannerText).f;
  protected readonly mapy = computed(() => this.st.options().some((o) => o.route.mapy));
  protected readonly rows = computed(() => {
    const all = this.st.options();
    return all.map((o) => ({
      o,
      on: o.route === this.st.route() && o.avoid === this.st.avoid(),
      km: this.f.t('pl.kmV', { km: Math.round(o.km) }),
      time: fdur(this.f, o.min),
      eur: formatEur(o.eur, this.f.locale),
      mapy: !!o.route.mapy,
      tags: MODES.filter((m) => all.every((x) => BY[m](o) <= BY[m](x))),
    }));
  });
}
