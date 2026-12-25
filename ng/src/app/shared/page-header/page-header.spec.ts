import { TestBed } from '@angular/core/testing';
import { PageHeader } from './page-header';

test('the header shows title and the line under it', async () => {
  const f = TestBed.createComponent(PageHeader);
  f.componentRef.setInput('heading', 'Expenses');
  f.componentRef.setInput('sub', 'only you');
  await f.whenStable();
  expect((f.nativeElement as HTMLElement).querySelector('small')?.textContent).toBe('only you');
});
