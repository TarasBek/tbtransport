import { TestBed } from '@angular/core/testing';
import { Toasts } from '../../core/toasts';
import { ToastHost } from './toast-host';

test('a message appears and goes away when tapped', async () => {
  const f = TestBed.createComponent(ToastHost);
  TestBed.inject(Toasts).show('offline.saved');
  await f.whenStable();
  const el = f.nativeElement as HTMLElement;
  expect(el.querySelector('.toast')?.textContent?.trim()).toBe('offline.saved');
  el.querySelector<HTMLButtonElement>('.toast')?.click();
  await f.whenStable();
  expect(el.querySelector('.toast')).toBeNull();
});
