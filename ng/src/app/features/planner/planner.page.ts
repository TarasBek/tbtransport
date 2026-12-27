/* 🛣️ Road planner: tolls, vignettes and toll-free detours for a route; saved routes; Google Maps links. */
import { ChangeDetectionStrategy, Component, ElementRef, inject, viewChild } from '@angular/core';
import { PageHeader } from '../../shared/page-header/page-header';
import { TPipe } from '../../shared/pipes/t.pipe';
import { BuyCard } from './cards/buy-card';
import { DieselCard } from './cards/diesel-card';
import { SaveBar } from './cards/save-bar';
import { SavedCard } from './cards/saved-card';
import { SettingsCard } from './cards/settings-card';
import { SitesCard } from './cards/sites-card';
import { FuelCard } from './fuel/fuel-card';
import { RouteForm } from './form/route-form';
import { ItemsCard } from './items/items-card';
import { PlannerCfg } from './planner-cfg';
import { PlannerSaved } from './planner-saved';
import { PlannerState } from './planner-state';
import { PlannerText } from './planner-text';
import { PlannerWhole } from './planner-whole';
import { QuoteCard } from './quote/quote-card';
import { RouteCard } from './result/route-card';

@Component({
  selector: 'tb-planner-page',
  imports: [
    PageHeader,
    TPipe,
    QuoteCard,
    RouteForm,
    RouteCard,
    ItemsCard,
    BuyCard,
    FuelCard,
    DieselCard,
    SitesCard,
    SettingsCard,
    SavedCard,
    SaveBar,
  ],
  providers: [PlannerCfg, PlannerState, PlannerText, PlannerWhole, PlannerSaved],
  templateUrl: './planner.page.html',
  styleUrl: './planner.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlannerPage {
  protected readonly st = inject(PlannerState);
  private readonly res = viewChild<ElementRef<HTMLElement>>('res');

  /** after calculating or opening a route the result comes into view */
  protected toResult(): void {
    queueMicrotask(() =>
      this.res()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
  }
}
