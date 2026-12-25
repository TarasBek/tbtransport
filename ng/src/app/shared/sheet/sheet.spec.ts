import { TestBed } from '@angular/core/testing';
import { Sheet } from './sheet';

test('a tap outside closes the sheet', async () => {
  const f = TestBed.createComponent(Sheet);
  f.componentRef.setInput('heading', 'Receipts');
  const closed = vi.fn();
  f.componentInstance.closed.subscribe(closed);
  await f.whenStable();
  (f.nativeElement as HTMLElement).querySelector<HTMLElement>('.veil')?.click();
  expect(closed).toHaveBeenCalled();
});
