/* How a client pays: days, a quick payment with its discount, days counted from the documents. */
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { QUICK_PCT, type Buyer } from '../../../lib/bill';
import { parseNum } from '../../../lib/money';
import { Field } from '../../../shared/field/field';
import { TPipe } from '../../../shared/pipes/t.pipe';

const MAX_PCT = 50;

@Component({
  selector: 'tb-buyer-terms',
  templateUrl: './buyer-terms.html',
  styleUrl: './buyer-terms.css',
  imports: [Field, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BuyerTerms {
  readonly buyer = input.required<Buyer>();
  readonly changed = output<Buyer>();

  protected set(patch: Partial<Buyer>): void {
    this.changed.emit({ ...this.buyer(), ...patch });
  }
  protected setDays(value: string): void {
    this.set({ days: Math.max(0, parseInt(value, 10) || 0) });
  }
  /** a quick payment is counted from the documents; the switch below can still change that */
  protected setQuick(on: boolean): void {
    this.set({ off: on ? QUICK_PCT : 0, fromDocs: on });
  }
  protected setOff(value: string): void {
    this.set({ off: Math.min(MAX_PCT, Math.max(0, parseNum(value) ?? 0)) });
  }
}
