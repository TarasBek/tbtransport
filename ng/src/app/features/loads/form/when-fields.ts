/* A date with «from – to» times (loading or unloading). Draws only. */
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TPipe } from '../../../shared/pipes/t.pipe';

export interface When {
  date: string;
  from: string;
  to: string;
}

@Component({
  selector: 'tb-when-fields',
  imports: [TPipe],
  template: `
    <label>
      {{ label() }}
      <input
        #d
        type="date"
        [attr.data-f]="keys()[0]"
        [min]="min()"
        [class.bad]="bad() === keys()[0]"
        [value]="value().date"
        (change)="emit({ date: d.value })"
      />
    </label>
    <div class="g2">
      <label>
        {{ 'form.from' | t }}
        <input
          #a
          type="time"
          [attr.data-f]="keys()[1]"
          [class.bad]="bad() === keys()[1]"
          [value]="value().from"
          (change)="emit({ from: a.value })"
        />
      </label>
      <label>
        {{ 'form.to' | t }}
        <input
          #b
          type="time"
          [attr.data-f]="keys()[2]"
          [class.bad]="bad() === keys()[2]"
          [value]="value().to"
          (change)="emit({ to: b.value })"
        />
      </label>
    </div>
  `,
  styleUrl: './form.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WhenFields {
  readonly label = input.required<string>();
  /** data-f of the date and both times, e.g. ld, l1, l2 */
  readonly keys = input.required<readonly [string, string, string]>();
  readonly value = input.required<When>();
  readonly min = input('');
  readonly bad = input('');
  readonly changed = output<When>();
  protected emit(p: Partial<When>): void {
    this.changed.emit({ ...this.value(), ...p });
  }
}
