/* The small map of the logists' page: Europe, the trip and the van where the schedule puts it (not GPS). */
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { EU_PATH } from '../../../lib/eu-path';
import { type MapScene } from '../../../lib/eu-map';
import { TPipe } from '../../../shared/pipes/t.pipe';

/* sizes in map units (× scene.u) */
export const SIZE = {
  halo: 5,
  roadAll: 2.2,
  roadDone: 3.2,
  line: 2,
  lineDone: 3,
  dash: 5,
  a: 4.5,
  b: 5,
  edge: 2,
  dot: 6,
  pulse: 22,
  font: 11,
  gap: 9,
  lift: 4,
  vanX: 15,
  vanY: 22,
  van: 0.75,
  ring: 3,
};

@Component({
  selector: 'tb-view-map',
  templateUrl: './view-map.html',
  styleUrls: ['../view.css', './view-map.css'],
  imports: [TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ViewMap {
  readonly scene = input.required<MapScene>();
  protected readonly land = EU_PATH;
  protected readonly S = SIZE;

  protected x(p: [number, number], anchor: 'start' | 'end'): number {
    return p[0] + (anchor === 'end' ? -1 : 1) * SIZE.gap * this.scene().u;
  }
  protected vanAt(): string {
    const s = this.scene(),
      v = s.van ?? [0, 0];
    return `translate(${v[0] - SIZE.vanX * s.u},${v[1] - SIZE.vanY * s.u}) scale(${SIZE.van * s.u})`;
  }
}
