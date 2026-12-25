/* «The driver is at the loading place since 10:20» – when the phone saw the driver arrive. */
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { type Load } from '../../../lib/loads.model';
import { TPipe } from '../../../shared/pipes/t.pipe';

const HM = 5;

@Component({
  selector: 'tb-arrived',
  imports: [TPipe],
  template: `
    @if (at(); as a) {
      <p class="ok">
        🟢
        @if (logist()) {
          {{ (a[0] === 'to' ? 'loads.arr.toLg' : 'loads.arr.fromLg') | t: { t: a[1] } }}
        } @else {
          {{ (a[0] === 'to' ? 'loads.arr.to' : 'loads.arr.from') | t }}
        }
      </p>
    }
  `,
  styles:
    '.ok { margin: var(--sp-1) 0 0; color: var(--ok); font-size: var(--fs-s); font-weight: var(--fw-bold); }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Arrived {
  readonly load = input.required<Load>();
  readonly logist = input(false);
  protected readonly at = computed((): ['to' | 'from', string] | null => {
    const l = this.load(),
      hm = (t: string): string => new Date(t).toTimeString().slice(0, HM);
    if (l.status === 'loaded' && l.at_to) return ['to', hm(l.at_to)];
    if (['taken', 'onway'].includes(l.status) && l.at_from) return ['from', hm(l.at_from)];
    return null;
  });
}
