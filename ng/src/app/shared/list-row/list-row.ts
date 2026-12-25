/* One row of a journal: a date badge, a bold title (with optional link), a grey line, an amount at the right,
   and room for action buttons under it (content). */
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'tb-list-row',
  templateUrl: './list-row.html',
  styleUrl: './list-row.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListRow {
  readonly badge = input<string>();
  readonly heading = input.required<string>();
  readonly sub = input<string>();
  readonly amount = input<string>();
  /** a small «📍 map» link after the title */
  readonly link = input<string>();
  readonly linkLabel = input<string>();
}
