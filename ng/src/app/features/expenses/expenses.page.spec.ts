import { TestBed } from '@angular/core/testing';
import { DocsStore } from '../../core/docs-store';
import { DemoDocs } from '../../core/demo';
import { Dialogs } from '../../shared/dialog/dialogs';
import { ExpensesPage } from './expenses.page';

const rows = (el: HTMLElement): number => el.querySelectorAll('tb-list-row').length;
const type = (el: HTMLElement, f: string, v: string): void => {
  const i = el.querySelector<HTMLInputElement>(`[data-f=${f}]`);
  if (!i) throw new Error('no field ' + f);
  i.value = v;
  i.dispatchEvent(new Event('input'));
};
const press = (el: HTMLElement, text: string): void =>
  Array.from(el.querySelectorAll<HTMLButtonElement>('button'))
    .find((b) => b.textContent?.includes(text))
    ?.click();

async function open(): Promise<{ el: HTMLElement; stable: () => Promise<void>; docs: DemoDocs }> {
  TestBed.configureTestingModule({ providers: [{ provide: DocsStore, useClass: DemoDocs }] });
  const f = TestBed.createComponent(ExpensesPage);
  await f.whenStable();
  return {
    el: f.nativeElement as HTMLElement,
    stable: () => f.whenStable(),
    docs: TestBed.inject(DocsStore) as DemoDocs,
  };
}

test('adding an expense: checks the amount, saves, clears the form', async () => {
  const { el, stable } = await open();
  expect(rows(el)).toBe(3);
  press(el, 'expenses.form.add');
  await stable();
  expect(el.querySelector('.msg')?.textContent?.trim()).toBe('expenses.msg.amount');
  type(el, 'amount', '50,5');
  type(el, 'liters', '30');
  await stable();
  expect(el.querySelector('[data-f=perLiter]')?.textContent).toContain('1');
  press(el, 'expenses.form.add');
  await new Promise((r) => setTimeout(r, 0));
  await stable();
  expect(rows(el)).toBe(4);
  expect(el.querySelector('.msg')?.textContent?.trim()).toBe('expenses.msg.added');
  expect(el.querySelector<HTMLInputElement>('[data-f=amount]')?.value).toBe('');
});

test('the month filter narrows the list', async () => {
  const { el, stable } = await open();
  const m = el.querySelector<HTMLSelectElement>('[data-f=month]');
  if (!m) throw new Error('no month filter');
  m.value = '2026-11';
  m.dispatchEvent(new Event('change'));
  await stable();
  expect(rows(el)).toBe(1);
});

test('editing keeps the record and deleting asks first', async () => {
  const { el, stable, docs } = await open();
  press(el, '✏️');
  await stable();
  expect(el.querySelector('tb-card h2')?.textContent).toBe('expenses.form.edit');
  type(el, 'amount', '90');
  press(el, 'common.save');
  await new Promise((r) => setTimeout(r, 0));
  await stable();
  const saved = docs
    .list('ausgaben')
    .rows()
    ?.find((r) => r.id === 'e1')?.data as { amount: number; created: string };
  expect(saved.amount).toBe(90);
  expect(saved.created).toBe('2026-12-20T10:00:00Z');
  const dialogs = TestBed.inject(Dialogs);
  press(el, '✕');
  dialogs.current()?.answer(true);
  await new Promise((r) => setTimeout(r, 0));
  await stable();
  expect(rows(el)).toBe(2);
});
