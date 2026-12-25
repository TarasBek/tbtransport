/* 30 days ahead: each day free / busy / not available, from the plan and the status; a tap sets a day by hand. */
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { I18n } from '../../../core/i18n';
import { addDays, dayState, effective, type StatusState } from '../../../lib/status';
import { fromIso } from '../../../lib/dates';
import { TPipe } from '../../../shared/pipes/t.pipe';

const DAYS = 30;

@Component({
  selector: 'tb-day-strip',
  templateUrl: './day-strip.html',
  styleUrl: './day-strip.css',
  imports: [TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DayStrip {
  private readonly i18n = inject(I18n);
  readonly d = input.required<StatusState>();
  readonly today = input.required<string>();
  readonly dayTap = output<string>();

  protected readonly days = computed(() => {
    const d = this.d(),
      td = this.today(),
      e = effective(d, td),
      wd = new Intl.DateTimeFormat(this.i18n.locale, { weekday: 'short' });
    return Array.from({ length: DAYS }, (_x, i) => {
      const day = addDays(td, i),
        dt = fromIso(day);
      return {
        day,
        st: dayState(d, day, e, td),
        wd: wd.format(dt).replace('.', '').slice(0, 2),
        n: dt.getDate(),
        hand: !!d.days[day],
        today: i === 0,
      };
    });
  });
}
