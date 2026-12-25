/* A card that opens on tap (closed at first): <tb-fold [heading]="…">content</tb-fold>. */
import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

@Component({
  selector: 'tb-fold',
  templateUrl: './fold.html',
  styleUrl: './fold.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Fold {
  readonly heading = input.required<string>();
  /** open or closed; kept by the parent if it wants */
  readonly open = model(false);
}
