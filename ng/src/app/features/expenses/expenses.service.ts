/* 💶 The expenses of the signed-in user: the list, saving, removing. Screens use this, never the database. */
import { Injectable, computed, inject } from '@angular/core';
import { DocsStore } from '../../core/docs-store';
import { KEYS, LocalSettings } from '../../core/storage';
import { NS, SETTINGS_ID, byNewest, toExpense, type Expense } from './expense.model';

const BASE36 = 36;

@Injectable({ providedIn: 'root' })
export class ExpensesService {
  private readonly store = inject(DocsStore);
  private readonly settings = inject(LocalSettings);
  private readonly list = this.store.list(NS);

  /** null while loading */
  readonly expenses = computed<Expense[] | null>(() => {
    const rows = this.list.rows();
    return (
      rows &&
      rows
        .filter((r) => r.id !== SETTINGS_ID)
        .map((r) => toExpense(r.id, r.data))
        .filter((x) => x.date)
        .sort(byNewest)
    );
  });
  readonly error = this.list.error;

  /** «VAT back» was switched off for the last new expense: new ones start with it off */
  get vatBackOff(): boolean {
    return this.settings.get(KEYS.vatBack) === '0';
  }
  rememberVatBack(on: boolean): void {
    this.settings.set(KEYS.vatBack, on ? '1' : '0');
  }

  async add(record: Record<string, unknown>): Promise<string> {
    const id = 'e' + Date.now().toString(BASE36); /* same id style as the old page */
    await this.store.put(NS, id, { ...record, created: new Date().toISOString() });
    this.vignettesChanged();
    return id;
  }

  /** keeps what the form does not show (created, receipt files …) */
  async update(id: string, record: Record<string, unknown>): Promise<void> {
    const old = this.list.rows()?.find((r) => r.id === id)?.data ?? {};
    await this.store.put(NS, id, { ...(old as object), ...record });
    this.vignettesChanged();
  }

  async remove(x: Expense): Promise<void> {
    await this.store.remove(NS, x.id);
    if (x.vigC) this.vignettesChanged();
  }

  /** the status page shows valid vignettes; this tells it to look again (as the old page does) */
  private vignettesChanged(): void {
    this.settings.set(KEYS.vignettes, String(Date.now()));
  }
}
