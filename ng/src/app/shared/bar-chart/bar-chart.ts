/* Horizontal bars: a label, a bar as long as the share of the biggest value, the amount. */
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export interface Bar {
  label: string;
  value: number;
  text: string;
}

@Component({
  selector: 'tb-bar-chart',
  templateUrl: './bar-chart.html',
  styleUrl: './bar-chart.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BarChart {
  readonly rows = input.required<readonly Bar[]>();
  protected readonly bars = computed(() => {
    const max = Math.max(1, ...this.rows().map((r) => r.value));
    return this.rows().map((r) => ({ ...r, share: r.value / max }));
  });
}
