/* The list of suggestions under a field (towns, streets, places): a bold name and a grey line; tap or Enter picks. */
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

export interface Suggestion {
  title: string;
  sub?: string;
}

@Component({
  selector: 'tb-suggest',
  templateUrl: './suggest.html',
  styleUrl: './suggest.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Suggest {
  readonly items = input.required<readonly Suggestion[]>();
  /** id of the list, for the field's aria-controls */
  readonly listId = input.required<string>();
  /** a grey line instead of the list (searching…, nothing found) */
  readonly note = input('');
  readonly picked = output<number>();
}
