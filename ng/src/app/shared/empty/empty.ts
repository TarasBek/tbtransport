/* A grey line in place of a list: nothing yet, loading, or an error. */
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'tb-empty',
  template: `<p
    [class]="kind()"
    [attr.role]="kind() === 'error' ? 'alert' : null"
    [attr.aria-busy]="kind() === 'loading'"
  >
    {{ text() }}
  </p>`,
  styleUrl: './empty.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Empty {
  readonly text = input.required<string>();
  readonly kind = input<'empty' | 'loading' | 'error'>('empty');
}
