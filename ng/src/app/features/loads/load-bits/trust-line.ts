/* Why the other side can be trusted: checked company, CMR insurance, done trips, payments, cancellations. */
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { trustParts } from '../../../lib/loads';
import { type Trust } from '../../../lib/loads.model';
import { TPipe } from '../../../shared/pipes/t.pipe';

@Component({
  selector: 'tb-trust-line',
  imports: [TPipe],
  template: `
    @if (parts().length) {
      <p class="tr">
        @for (p of parts(); track p[0]; let last = $last) {
          {{ p[0] | t: p[1] }}{{ last ? '' : ' · ' }}
        }
      </p>
    }
  `,
  styles: '.tr { margin: var(--sp-1) 0 0; font-size: var(--fs-s); font-weight: var(--fw-bold); }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TrustLine {
  readonly trust = input<Trust>();
  protected readonly parts = computed(() => trustParts(this.trust()));
}
