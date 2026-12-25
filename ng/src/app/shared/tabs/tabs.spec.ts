import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Tabs } from './tabs';

test('the menu links new screens by route and old pages by address', async () => {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const f = TestBed.createComponent(Tabs);
  f.componentRef.setInput('items', [
    { id: 'exp', label: 'Expenses', icon: 'receipt', route: '/expenses' },
    { id: 'st', label: 'Status', icon: 'truck', href: '../status.html' },
  ]);
  f.componentRef.setInput('active', 'exp');
  await f.whenStable();
  const a = (f.nativeElement as HTMLElement).querySelectorAll('a');
  expect(a[0].getAttribute('aria-current')).toBe('page');
  expect(a[1].getAttribute('href')).toBe('../status.html');
});
