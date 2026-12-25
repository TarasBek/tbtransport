import { TestBed } from '@angular/core/testing';
import { Card } from './card';

test('a card shows its heading only when it has one', async () => {
  const f = TestBed.createComponent(Card);
  await f.whenStable();
  expect((f.nativeElement as HTMLElement).querySelector('h2')).toBeNull();
  f.componentRef.setInput('heading', 'Expenses');
  await f.whenStable();
  expect((f.nativeElement as HTMLElement).querySelector('h2')?.textContent).toBe('Expenses');
});
