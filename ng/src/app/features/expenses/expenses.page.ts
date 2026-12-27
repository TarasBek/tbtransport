/* 💶 Expenses screen: the form, the period filter, the sums and the journal. Takes the data from ExpensesService;
   the parts below only draw and report what was pressed. */
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { periodFilter } from '../../core/cadences';
import { errorCode } from '../../core/errors';
import { I18n } from '../../core/i18n';
import { Card } from '../../shared/card/card';
import { Dialogs } from '../../shared/dialog/dialogs';
import { Empty } from '../../shared/empty/empty';
import { PageHeader } from '../../shared/page-header/page-header';
import { PeriodSelect } from '../../shared/period-select/period-select';
import { TPipe } from '../../shared/pipes/t.pipe';
import { dmy } from '../../lib/dates';
import { formatEur } from '../../lib/money';
import {
  blankDraft,
  draftOf,
  problem,
  recordOf,
  toExpense,
  type Draft,
  type Expense,
} from './expense.model';
import { applyReceipt, receiptsOf } from './receipt-scan';
import { ReceiptReader } from './receipt-reader.service';
import { DocFiles } from '../../core/doc-files';
import { FilesSheet } from '../../shared/files-sheet/files-sheet';
import { Toasts } from '../../core/toasts';
import { ExpenseForm } from './expense-form/expense-form';
import { ExpenseList } from './expense-list/expense-list';
import { ExpenseSummary } from './expense-summary/expense-summary';
import { ExpensesService } from './expenses.service';
import { summarize } from './summary';

type Message = { key: string; params?: Record<string, string> } | null;

@Component({
  selector: 'tb-expenses-page',
  templateUrl: './expenses.page.html',
  styleUrl: './expenses.page.css',
  imports: [
    PageHeader,
    Card,
    Empty,
    ExpenseForm,
    ExpenseList,
    ExpenseSummary,
    FilesSheet,
    TPipe,
    PeriodSelect,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpensesPage {
  private readonly service = inject(ExpensesService);
  private readonly dialogs = inject(Dialogs);
  private readonly i18n = inject(I18n);
  private readonly reader = inject(ReceiptReader);
  private readonly files = inject(DocFiles);
  private readonly toasts = inject(Toasts);
  protected readonly canScan = this.reader.available;
  protected readonly hasScanner = this.reader.hasScanner;
  protected readonly scanning = signal(false);
  /** the scanned receipt photo, saved to the Drive together with the new expense */
  private photo: Blob | null = null;
  private readonly sheetId = signal<string | null>(null);
  /** the expense whose receipts are open (follows the list, so new files show at once) */
  protected readonly sheetOf = computed(() => {
    const x = this.sheetFor();
    return x ? receiptsOf(x) : null;
  });
  protected readonly sheetFor = computed(
    () => (this.all() ?? []).find((x) => x.id === this.sheetId()) ?? null,
  );

  protected readonly all = this.service.expenses;
  protected readonly error = this.service.error;
  /** opens on the cadence that is going on; without one – everything */
  protected readonly period = periodFilter(this.all);
  protected readonly shown = this.period.shown;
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
      else await this.attachPhoto(await this.service.add(recordOf(d)), recordOf(d));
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
      note: t(x.files.length ? 'expenses.del.noteFiles' : 'expenses.del.note'),
    });
    if (!ok) return;
    await this.service.remove(x);
    await this.files.trashAll(x.files).catch(() => this.toasts.show('receipts.failed'));
  }

  protected openReceipts(x: Expense): void {
    this.sheetId.set(x.id);
  }
  protected closeReceipts(): void {
    this.sheetId.set(null);
  }

  /** scans (or takes the photo), reads it and puts what was found into the form */
  protected async scanReceipt(draft: Draft, file?: File): Promise<void> {
    this.scanning.set(true);
    try {
      const r = await this.reader.read(file);
      if (!r) return;
      const s = applyReceipt(draft, r.receipt, this.service.vatBackOff);
      this.photo = r.photo;
      this.start.set(s.draft);
      this.message.set({
        key: s.foreign
          ? 'expenses.scan.foreign'
          : r.doubt
            ? 'expenses.scan.doubt'
            : r.found
              ? 'expenses.scan.check'
              : 'expenses.scan.unread',
        params: { cur: s.foreign ?? '' },
      });
    } catch (e) {
      this.message.set({ key: 'expenses.scan.failed', params: { code: errorCode(e) } });
    } finally {
      this.scanning.set(false);
    }
  }

  private async attachPhoto(id: string, record: Record<string, unknown>): Promise<void> {
    const photo = this.photo;
    this.photo = null;
    if (!photo) return;
    if (!(await this.files.connected().catch(() => false)))
      return this.toasts.show('receipts.notSaved');
    try {
      await this.files.add(receiptsOf(toExpense(id, record)), [photo]);
      this.toasts.show('receipts.onDrive');
    } catch {
      this.toasts.show('receipts.failed');
    }
  }

  protected rememberVatBack(on: boolean): void {
    this.service.rememberVatBack(on);
  }
}
