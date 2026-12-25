/* 🗺 The route on an outline of Europe: paid stretches in colour, detours in green; tap a line for its price. */
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { EU_PATH } from '../../../lib/planner/eu-path';
import { type MapView } from '../../../lib/planner/map';
import { TPipe } from '../../../shared/pipes/t.pipe';

/** the text shown for a line: bold first line, then smaller ones */
export interface MapTip {
  title: string;
  lines: string[];
}
/** near the top the tip opens below the finger */
const TIP_FLIP_PX = 84;

@Component({
  selector: 'tb-pl-map',
  imports: [TPipe],
  templateUrl: './route-map.html',
  styleUrl: './route-map.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RouteMap {
  readonly view = input.required<MapView>();
  /** by stretch id; 'free:<cc>' for a free country part, 'det:<id>' for a detour */
  readonly tips = input.required<Record<string, MapTip>>();
  protected readonly eu = EU_PATH;
  protected readonly on = signal<{ id: string; x: number; y: number; below: boolean } | null>(null);
  protected readonly tip = computed(() => {
    const o = this.on();
    return o ? (this.tips()[o.id] ?? null) : null;
  });
  protected readonly w = computed(() => this.view().u);

  protected show(id: string, e: PointerEvent | MouseEvent, box: HTMLElement): void {
    const b = box.getBoundingClientRect();
    const y = e.clientY - b.top;
    this.on.set({ id, x: e.clientX - b.left, y, below: y < TIP_FLIP_PX });
  }
  protected hide(): void {
    this.on.set(null);
  }
}
