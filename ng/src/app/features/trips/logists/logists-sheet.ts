/* 👥 «My logists»: add a name, tap one to fill in the firm, address, UID and how it pays – invoices take it from here. */
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { blankBuyer, findBuyer, type Buyer } from '../../../lib/bill';
import { firmProblem } from '../../../lib/firm';
import { Button } from '../../../shared/button/button';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { Sheet } from '../../../shared/sheet/sheet';
import { BuyerFields } from '../buyer/buyer-fields';
import { BuyerTerms } from '../buyer/buyer-terms';
import { LogistAdd } from './logist-add';

@Component({
  selector: 'tb-logists-sheet',
  templateUrl: './logists-sheet.html',
  styleUrl: './logists-sheet.css',
  imports: [BuyerFields, BuyerTerms, Button, LogistAdd, Sheet, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LogistsSheet {
  readonly names = input.required<readonly string[]>();
  readonly buyers = input.required<readonly Buyer[]>();
  /** opened from the trip form: a new name goes straight into the trip, without its details */
  readonly forTrip = input(false);
  readonly closed = output<void>();
  readonly add = output<string>();
  readonly removed = output<string>();
  readonly save = output<Buyer>();
  protected readonly editing = signal<Buyer | null>(null);
  protected readonly wrong = signal('');
  protected readonly rows = computed(() =>
    this.names().map((name) => {
      const b = findBuyer(this.buyers(), name);
      return { name, sub: b ? [b.city, b.vat].filter(Boolean).join(' · ') : '' };
    }),
  );

  protected added(name: string): void {
    this.add.emit(name);
    if (!this.forTrip()) this.open(name);
  }

  protected open(name: string): void {
    this.wrong.set('');
    this.editing.set(findBuyer(this.buyers(), name) ?? blankBuyer(name));
  }

  protected send(b: Buyer): void {
    const p = firmProblem({ country: b.country, iban: '', email: b.email ?? '' });
    this.wrong.set(p ?? '');
    if (p) return;
    this.save.emit(b);
    this.editing.set(null);
  }

  /** back button and a tap outside: from the details to the list, from the list out */
  protected close(): void {
    if (this.editing()) this.editing.set(null);
    else this.closed.emit();
  }
}
