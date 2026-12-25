/* 🛣️ The route form: from, to, via, the kind of route, days on the road (for vignettes), calculate. */
import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { type Mode, MODES } from '../../../lib/planner/calc';
import { Button } from '../../../shared/button/button';
import { Card } from '../../../shared/card/card';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { PlannerState } from '../planner-state';
import { PlaceField } from './place-field';

@Component({
  selector: 'tb-pl-form',
  imports: [Button, Card, TPipe, PlaceField],
  templateUrl: './route-form.html',
  styleUrl: '../planner.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RouteForm {
  protected readonly st = inject(PlannerState);
  protected readonly modes = MODES;
  readonly calculated = output<void>();

  protected setMode(v: string): void {
    this.st.setMode(v as Mode);
  }
  protected async go(): Promise<void> {
    await this.st.calc();
    if (this.st.route()) this.calculated.emit();
  }
}
