/* 📍 The route in the driver's navigation app: one link, or parts (normal roads to the border, toll-free from it)
   + the whole road. Google avoids tolls itself, Mapy.com is led by points, Waze only knows the destination. */
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NavChoice } from '../../../core/nav-app';
import { flag } from '../../../lib/planner/countries';
import { gmAvoidUrl, type GmLink, gmLinks, gmWholeUrl } from '../../../lib/planner/gmaps';
import { mapyWholeUrl, NAV_APPS, navName, partUrl, wazeUrl } from '../../../lib/planner/nav';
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
  protected readonly tollFree = computed(() => !this.st.route()?.items.length);
  protected readonly nav = inject(NavChoice);
  protected readonly apps = NAV_APPS;
  protected readonly appName = computed(() => navName(this.nav.app()));
  /** Waze takes no points on the way: the user's stop gets its own button */
  protected readonly stop = computed(() => {
    const via = this.nav.app() === 'waze' ? this.both()?.e.via : null;
    return via ? { u: wazeUrl(via.g), name: via.label } : null;
  });
  /** every paid stretch avoided: Google itself avoids tolls on the whole route */
  protected readonly avoidAll = computed(() => {
    const b = this.both();
    if (!b) return '';
    const { from, to, via } = b.e;
    if (this.nav.app() === 'waze') return wazeUrl(to.g);
    if (this.nav.app() === 'mapy') return mapyWholeUrl(b.p, b.e);
    return gmAvoidUrl(from.g, to.g, via ? [via.g] : [], 't');
  });
  /** the whole road in one link; Waze has none */
  protected readonly whole = computed(() => {
    const b = this.both();
    if (!b || this.nav.app() === 'waze') return '';
    return this.nav.app() === 'mapy' ? mapyWholeUrl(b.p, b.e) : gmWholeUrl(b.p, b.e);
  });

  protected url(l: GmLink): string {
    return partUrl(this.nav.app(), l);
  }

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
