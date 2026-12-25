/* A white card with an optional grey uppercase heading. */
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'tb-card',
  templateUrl: './card.html',
  styleUrl: './card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Card {
  readonly heading = input<string>();
}
