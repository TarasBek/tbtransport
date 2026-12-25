/* A row of small number tiles: «115 € Brutto · 98 € Netto …». */
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export interface Tile {
  value: string;
  label: string;
}

@Component({
  selector: 'tb-stat-tiles',
  templateUrl: './stat-tiles.html',
  styleUrl: './stat-tiles.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatTiles {
  readonly tiles = input.required<readonly Tile[]>();
  /** tiles per row; 0 = all in one row */
  readonly columns = input(0);
}
