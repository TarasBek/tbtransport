/* 🛒 Official vignette and toll payment sites, grouped by how the road is paid. */
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { flag } from '../../../lib/planner/countries';
import { VLINKS } from '../../../lib/planner/links-data';
import { country } from '../../../lib/planner/notes';
import { Fold } from '../../../shared/fold/fold';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { PlannerText } from '../planner-text';

@Component({
  selector: 'tb-pl-sites',
  imports: [Fold, TPipe],
  templateUrl: './sites-card.html',
  styleUrl: './sites-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SitesCard {
  private readonly f = inject(PlannerText).f;
  protected readonly groups = VLINKS.map((rows, g) => ({ title: 'pl.vl.' + g, rows }));
  protected name(cc: string): string {
    return flag(cc) + ' ' + country(this.f, cc);
  }
}
