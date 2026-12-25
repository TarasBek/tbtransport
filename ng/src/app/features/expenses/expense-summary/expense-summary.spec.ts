import { TestBed } from '@angular/core/testing';
import { toExpense } from '../expense.model';
import { summarize } from '../summary';
import { ExpenseSummary } from './expense-summary';

test('tiles, the diesel line and a bar per category', async () => {
  const f = TestBed.createComponent(ExpenseSummary);
  f.componentRef.setInput(
    'summary',
    summarize([
      toExpense('a', { date: '2026-12-20', cat: 'Diesel', amount: 84.5, vat: 20, liters: 52.3 }),
      toExpense('b', { date: '2026-12-18', cat: 'Parken', amount: 12, vat: 20 }),
    ]),
  );
  await f.whenStable();
  const el = f.nativeElement as HTMLElement;
  expect(el.querySelectorAll('.tiles > div').length).toBe(4);
  expect(el.querySelector('.diesel')?.textContent).toBe('expenses.sum.diesel');
  expect(el.querySelectorAll('.row').length).toBe(2);
});
