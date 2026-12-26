/* The filter above a journal: a cadence (work period), a month, or everything. Only draws and reports the choice. */
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TbDatePipe } from '../pipes/date.pipe';
import { TPipe } from '../pipes/t.pipe';

@Component({
  selector: 'tb-period-select',
  templateUrl: './period-select.html',
  styleUrl: './period-select.css',
  imports: [TPipe, TbDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PeriodSelect {
  readonly cadences = input.required<readonly { value: string; label: string }[]>();
  /** «2026-12» */
  readonly months = input.required<readonly string[]>();
  /** '' = everything */
  readonly value = input.required<string>();
  readonly valueChange = output<string>();
}
