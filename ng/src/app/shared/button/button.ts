/* The app's button: primary (black), secondary (outlined), soft (light blue tool button), ghost, danger. */
import { ChangeDetectionStrategy, Component, booleanAttribute, input, output } from '@angular/core';

export type ButtonKind = 'primary' | 'secondary' | 'soft' | 'ghost' | 'danger';

@Component({
  selector: 'tb-button',
  templateUrl: './button.html',
  styleUrl: './button.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.wide]': 'wide()' },
})
export class Button {
  readonly kind = input<ButtonKind>('primary');
  readonly wide = input(false, { transform: booleanAttribute });
  readonly small = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  /** shows a spinner and blocks the button while something is saved */
  readonly busy = input(false, { transform: booleanAttribute });
  /** text for screen readers when the button shows only an icon */
  readonly label = input<string>();
  readonly pressed = output<void>();
}
