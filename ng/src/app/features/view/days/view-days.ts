/* Availability for the next 14 days: free, on a trip, not available. */
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { I18n } from '../../../core/i18n';
import { fromIso } from '../../../lib/dates';
import { addDays, dayState, type Effective, type StatusState } from '../../../lib/status';
import { TPipe } from '../../../shared/pipes/t.pipe';

const DAYS = 14;
const WEEKDAY_LETTERS = 2;

@Component({
  selector: 'tb-view-days',
  templateUrl: './view-days.html',
  styleUrls: ['../view.css', './view-days.css'],
  imports: [TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ViewDays {
  private readonly fmt = new Intl.DateTimeFormat(inject(I18n).locale, { weekday: 'short' });
  readonly state = input.required<StatusState>();
  readonly eff = input.required<Effective>();
  readonly today = input.required<string>();

  protected readonly days = computed(() =>
    Array.from({ length: DAYS }, (_, i) => {
      const day = addDays(this.today(), i),
        d = fromIso(day);
      return {
        day,
        mark: dayState(this.state(), day, this.eff(), this.today()),
        wd: this.fmt.format(d).replace('.', '').slice(0, WEEKDAY_LETTERS),
        n: d.getDate(),
      };
    }),
  );
}
