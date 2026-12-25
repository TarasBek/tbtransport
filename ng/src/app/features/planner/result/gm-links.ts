/* 📍 Google Maps: one link, or the route in parts (normal roads to the border, toll-free from it) + the whole road. */
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { flag } from '../../../lib/planner/countries';
import { gmAvoidUrl, type GmLink, gmLinks, gmWholeUrl } from '../../../lib/planner/gmaps';
import { country, itemName } from '../../../lib/planner/notes';
import { allAvoided } from '../../../lib/planner/plan';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { PlannerState } from '../planner-state';
import { PlannerText } from '../planner-text';

@Component({
  selector: 'tb-pl-gm',
  imports: [TPipe],
  templateUrl: './gm-links.html',
  styleUrl: './gm-links.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GmLinks {
  private readonly st = inject(PlannerState);
  private readonly f = inject(PlannerText).f;
  private readonly both = computed(() => {
    const p = this.st.plan(),
      e = this.st.ends();
    return p && e ? { p, e } : null;
  });
  protected readonly links = computed(() => {
    const b = this.both();
    return b ? gmLinks(b.p, b.e) : [];
  });
  protected readonly all = computed(() => {
    const b = this.both();
    return !!b && allAvoided(b.p);
  });
  /** every paid stretch avoided: Google itself avoids tolls on the whole route */
  protected readonly avoidAll = computed(() => {
    const e = this.both()?.e;
    return e ? gmAvoidUrl(e.from.g, e.to.g, e.via ? [e.via.g] : [], 't') : '';
  });
  protected readonly whole = computed(() => {
    const b = this.both();
    return b ? gmWholeUrl(b.p, b.e) : '';
  });

  protected label(l: GmLink): string {
    const it = l.it,
      t = this.f.t;
    if (!it) return t('pl.gm.rest', { n: l.n });
    const name = country(this.f, it.cc);
    if (l.k === 'n')
      return t(l.vig ? 'pl.gm.toBorder' : 'pl.gm.toDetour', {
        n: l.n,
        c: flag(it.cc) + ' ' + name,
      });
    if (l.vig)
      return t(l.last ? 'pl.gm.borderEnd' : 'pl.gm.borderBorder', { n: l.n, f: flag(it.cc) });
    return t('pl.gm.detour', { n: l.n, c: it.kind === 'sp' ? itemName(this.f, it) : name });
  }
}
