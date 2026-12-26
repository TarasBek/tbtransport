/* The plan ahead: trips, free days, days off. */
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { type PlanItem } from '../../../lib/status';
import { TbDatePipe } from '../../../shared/pipes/date.pipe';
import { TPipe } from '../../../shared/pipes/t.pipe';

const TAG: Record<PlanItem['kind'], string> = {
  trip: 'pub.trip',
  off: 'pub.offShort',
  free: 'pub.freeT',
};

@Component({
  selector: 'tb-view-plan',
  templateUrl: './view-plan.html',
  styleUrls: ['../view.css', './view-plan.css'],
  imports: [TPipe, TbDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ViewPlan {
  readonly items = input.required<PlanItem[]>();
  readonly today = input.required<string>();
  protected readonly tag = TAG;

  protected isNow(p: PlanItem): boolean {
    const td = this.today();
    return (p.start || '') <= td && (p.end || p.start || '') >= td;
  }
}
