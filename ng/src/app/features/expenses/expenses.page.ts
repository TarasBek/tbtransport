/* 💶 Expenses screen: the form, the month filter, the sums and the journal. Takes the data from ExpensesService;
   the parts below only draw and report what was pressed. */
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { errorCode } from '../../core/errors';
import { I18n } from '../../core/i18n';
import { Card } from '../../shared/card/card';
import { Dialogs } from '../../shared/dialog/dialogs';
import { Empty } from '../../shared/empty/empty';
import { PageHeader } from '../../shared/page-header/page-header';
import { TbDatePipe } from '../../shared/pipes/date.pipe';
import { TPipe } from '../../shared/pipes/t.pipe';
import { dmy } from '../../lib/dates';
import { formatEur } from '../../lib/money';
import { blankDraft, draftOf, problem, recordOf, type Draft, type Expense } from './expense.model';
import { ExpenseForm } from './expense-form/expense-form';
import { ExpenseList } from './expense-list/expense-list';
import { ExpenseSummary } from './expense-summary/expense-summary';
import { ExpensesService } from './expenses.service';
import { monthsOf, summarize } from './summary';

type Message = { key: string; params?: Record<string, string> } | null;

@Component({
  selector: 'tb-expenses-page',
  templateUrl: './expenses.page.html',
  styleUrl: './expenses.page.css',
  imports: [PageHeader, Card, Empty, ExpenseForm, ExpenseList, ExpenseSummary, TPipe, TbDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpensesPage {
  private readonly service = inject(ExpensesService);
  private readonly dialogs = inject(Dialogs);
  private readonly i18n = inject(I18n);

  protected readonly all = this.service.expenses;
  protected readonly error = this.service.error;
  protected readonly month = signal('');
  protected readonly months = computed(() => monthsOf(this.all() ?? []));
  protected readonly shown = computed(() =>
    (this.all() ?? []).filter((x) => !this.month() || x.date.startsWith(this.month())),
  );
  protected readonly summary = computed(() => summarize(this.shown()));

  protected readonly editing = signal<Expense | null>(null);
  protected readonly start = signal<Draft>(blankDraft(undefined, this.service.vatBackOff));
  protected readonly busy = signal(false);
  protected readonly message = signal<Message>(null);

  protected startEdit(x: Expense): void {
    this.editing.set(x);
    this.start.set(draftOf(x));
    this.message.set(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected stopEdit(): void {
    const cat = this.start().cat;
    this.editing.set(null);
    this.start.set(blankDraft(cat, this.service.vatBackOff));
  }

  protected async save(d: Draft): Promise<void> {
    const wrong = problem(d);
    if (wrong) return this.message.set({ key: wrong });
    this.busy.set(true);
    try {
      const editing = this.editing();
      if (editing) await this.service.update(editing.id, recordOf(d));
      else await this.service.add(recordOf(d));
      this.message.set({ key: editing ? 'expenses.msg.saved' : 'expenses.msg.added' });
      this.editing.set(null);
      this.start.set(blankDraft(d.cat, this.service.vatBackOff));
    } catch (e) {
      this.message.set({ key: 'expenses.msg.failed', params: { code: errorCode(e) } });
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(x: Expense): Promise<void> {
    const t = this.i18n.t.bind(this.i18n);
    const ok = await this.dialogs.confirm({
      icon: '🗑',
      title: t('expenses.del.title'),
      danger: true,
      ok: t('common.delete'),
      cancel: t('common.cancel'),
      text:
        t('cat.' + x.cat) +
        (x.vendor ? ' · ' + x.vendor : '') +
        '\n' +
        dmy(x.date) +
        ' · ' +
        formatEur(x.amount, this.i18n.locale),
      note: t('expenses.del.note'),
    });
    if (ok) await this.service.remove(x);
  }

  protected rememberVatBack(on: boolean): void {
    this.service.rememberVatBack(on);
  }
}
