/* ▦ Draws a QR code for a link (squares in an SVG, no hand-made markup). */
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { qrGrid } from '../../lib/qr';

const MARGIN = 2;

@Component({
  selector: 'tb-qr',
  template: `
    <svg [attr.viewBox]="box()" role="img" [attr.aria-label]="label()">
      <rect class="bg" [attr.width]="size()" [attr.height]="size()" />
      @for (d of dots(); track $index) {
        <rect class="d" [attr.x]="d[0]" [attr.y]="d[1]" width="1" height="1" />
      }
    </svg>
  `,
  styles: `
    svg {
      display: block;
      width: 100%;
      max-width: 280px;
      margin: 0 auto;
      shape-rendering: crispEdges;
    }
    .bg {
      fill: var(--paper);
    }
    .d {
      fill: var(--paper-ink);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Qr {
  readonly text = input.required<string>();
  readonly label = input('QR');
  private readonly grid = computed(() => qrGrid(this.text()));
  protected readonly size = computed(() => this.grid().length + 2 * MARGIN);
  protected readonly box = computed(() => '0 0 ' + this.size() + ' ' + this.size());
  protected readonly dots = computed(() =>
    this.grid().flatMap((row, r) =>
      row.flatMap((dark, c) => (dark ? [[c + MARGIN, r + MARGIN]] : [])),
    ),
  );
}
