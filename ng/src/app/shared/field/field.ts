/* A labelled form row: <tb-field [label]="'expenses.form.date' | t"><input type="date" …></tb-field>. Styles the input, select or
   textarea put inside it, and shows a hint or an error under it. */
import { ChangeDetectionStrategy, Component, ViewEncapsulation, input } from '@angular/core';

@Component({
  selector: 'tb-field',
  templateUrl: './field.html',
  styleUrl: './field.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  /* the control comes from outside (content), so these styles may not be scoped to this template */
  encapsulation: ViewEncapsulation.None,
})
export class Field {
  readonly label = input.required<string>();
  readonly hint = input<string>();
  readonly error = input<string>();
}
