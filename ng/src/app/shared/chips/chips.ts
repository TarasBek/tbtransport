/* A row of choice buttons: categories (wrapping), or a 2- or 3-way switch (columns = 2 or 3). One is chosen. */
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

export interface Chip {
  value: string;
  label: string;
  icon?: string;
}

@Component({
  selector: 'tb-chips',
  templateUrl: './chips.html',
  styleUrl: './chips.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Chips {
  readonly options = input.required<readonly Chip[]>();
  readonly value = input<string>('');
  /** 0: as many in a row as fit; 2 or 3: equal columns */
  readonly columns = input(0);
  /** name of the group for screen readers */
  readonly label = input<string>();
  readonly valueChange = output<string>();
}
