/* 🧾 Drivers' invoices: to pay, overdue, paid; «I paid», the invoice itself, Excel for the accountant. */
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { type DriverInvoice } from '../../../../lib/loads.model';
import { Button } from '../../../../shared/button/button';
import { Chips, type Chip } from '../../../../shared/chips/chips';
import { TbDatePipe } from '../../../../shared/pipes/date.pipe';
import { Eur0Pipe } from '../../../../shared/pipes/money.pipe';
import { TPipe } from '../../../../shared/pipes/t.pipe';

type InvF = 'open' | 'late' | 'paid' | 'all';

@Component({
  selector: 'tb-lg-invoices',
  imports: [Button, Chips, TbDatePipe, Eur0Pipe, TPipe],
  templateUrl: './lg-invoices.html',
  styleUrls: ['../../load-bits/tag.css', '../../load-bits/card.css', '../lg-home/lg-home.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LgInvoices {
  readonly list = input<DriverInvoice[] | null>(null);
  readonly error = input('');
  readonly today = input.required<string>();
  readonly filters = input.required<Chip[]>();
  readonly view = output<DriverInvoice>();
  readonly paySent = output<DriverInvoice>();
  readonly xlsx = output<void>();
  protected readonly f = signal<InvF>('open');
  protected state(x: DriverInvoice): 'paid' | 'late' | 'open' {
    return x.paid_at ? 'paid' : x.inv.due < this.today() ? 'late' : 'open';
  }
  protected readonly shown = computed(() => {
    const f = this.f();
    return (this.list() ?? []).filter((x) => {
      const s = this.state(x);
      return f === 'all' || (f === 'open' ? s !== 'paid' : s === f);
    });
  });
  protected readonly sum = computed(() =>
    this.shown().reduce((a, x) => a + (Number(x.inv.total) || 0), 0),
  );
  protected pick(v: string): void {
    if (v === 'open' || v === 'late' || v === 'paid' || v === 'all') this.f.set(v);
  }
}
