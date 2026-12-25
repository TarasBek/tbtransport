import { TestBed } from '@angular/core/testing';
import { toExpense, type Expense } from '../expense.model';
import { ExpenseList } from './expense-list';

test('rows show category, vendor, sums and report edit / delete', async () => {
  const f = TestBed.createComponent(ExpenseList);
  const x = toExpense('e1', {
    date: '2026-12-20',
    cat: 'Diesel',
    vendor: 'OMV',
    amount: 84.5,
    vat: 20,
    liters: 52.3,
    pay: 'Karte',
  });
  f.componentRef.setInput('expenses', [x]);
  const edited: Expense[] = [],
    removed: Expense[] = [];
  f.componentInstance.edit.subscribe((e) => edited.push(e));
  f.componentInstance.remove.subscribe((e) => removed.push(e));
  await f.whenStable();
  const el = f.nativeElement as HTMLElement;
  expect(el.querySelector('.title b')?.textContent).toBe('⛽ cat.Diesel · OMV');
  expect(el.querySelector('small')?.textContent).toContain('l · ');
  const [, e, d] = Array.from(el.querySelectorAll<HTMLButtonElement>('tb-button button'));
  e.click();
  d.click();
  expect(edited[0].id).toBe('e1');
  expect(removed[0].id).toBe('e1');
});
