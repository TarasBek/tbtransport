/* The frame of a load card: short or whole, «More ▾ / Less ▴», marked when something needs attention. */
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TPipe } from '../../../shared/pipes/t.pipe';

@Component({
  selector: 'tb-load-frame',
  imports: [TPipe],
  template: `
    <article class="c" [class.att]="attention()" [class.me]="personal()" [class.fresh]="fresh()">
      <ng-content />
      <button type="button" class="more" (click)="flip.emit()">
        {{ open() ? ('loads.less' | t) + ' ▴' : ('loads.more' | t) + ' ▾' }}
      </button>
    </article>
  `,
  styleUrl: './load-frame.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoadFrame {
  readonly open = input(false);
  readonly attention = input(false);
  /** offered to this driver personally */
  readonly personal = input(false);
  /** changed since the last look */
  readonly fresh = input(false);
  readonly flip = output<void>();
}
