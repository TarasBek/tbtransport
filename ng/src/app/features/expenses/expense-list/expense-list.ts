/* The journal of expenses: one row each, with edit and delete buttons. Only draws; the page acts. */
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { netOf } from '../../../lib/expenses';
import { dmy } from '../../../lib/dates';
import { formatEur, formatNum } from '../../../lib/money';
import { I18n } from '../../../core/i18n';
import { Links } from '../../../platform/links';
import { Button } from '../../../shared/button/button';
import { ListRow } from '../../../shared/list-row/list-row';
import { TbDatePipe } from '../../../shared/pipes/date.pipe';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { catIcon, type Expense } from '../expense.model';

const PRICE_DECIMALS = 3;

@Component({
  selector: 'tb-expense-list',
  templateUrl: './expense-list.html',
  styleUrl: './expense-list.css',
  imports: [ListRow, Button, TPipe, TbDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpenseList {
  private readonly i18n = inject(I18n);
  private readonly links = inject(Links);
  readonly expenses = input.required<readonly Expense[]>();
  readonly edit = output<Expense>();
  readonly remove = output<Expense>();
  readonly receipts = output<Expense>();

  protected readonly rows = computed(() => this.expenses().map((x) => ({ x, ...this.view(x) })));

  private view(x: Expense): { heading: string; sub: string; amount: string; map: string } {
    const t = this.i18n.t.bind(this.i18n),
      loc = this.i18n.locale;
    const parts = [
      'Netto ' +
        formatEur(netOf(x), loc) +
        ' · USt ' +
        x.vat +
        ' %' +
        (x.vat > 0 && !x.vr ? ' ' + t('expenses.list.notBack') : ''),
    ];
    if (x.liters)
      parts.push(
        formatNum(x.liters, 1, loc) + ' l',
        formatNum(x.amount / x.liters, PRICE_DECIMALS, loc) + ' €/l',
      );
    if (x.vigC && x.vigTo) parts.push(t('expenses.list.vignetteTo', { date: dmy(x.vigTo) }));
    if (x.pay) parts.push(t('pay.' + x.pay));
    if (x.note) parts.push(x.note);
    return {
      heading: catIcon(x.cat) + ' ' + t('cat.' + x.cat) + (x.vendor ? ' · ' + x.vendor : ''),
      sub: parts.join(' · '),
      amount: formatEur(x.amount, loc),
      map: x.vendor
        ? this.links.mapsSearch(x.vendor)
        : x.vendorG
          ? this.links.mapsSearch(x.vendorG.join(','))
          : '',
    };
  }
}
