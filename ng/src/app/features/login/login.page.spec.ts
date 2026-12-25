import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { signal } from '@angular/core';
import { Auth, type User } from '../../core/auth';
import { LoginPage } from './login.page';

class FakeAuth extends Auth {
  readonly user = signal<User | null | undefined>(null);
  signInWithPassword = vi.fn(async () => this.user.set({ id: 'u', email: 'a@b.c' }));
  signInWithGoogle = vi.fn(async () => undefined);
  signOut = vi.fn(async () => undefined);
}

test('signing in with e-mail and password opens the expenses', async () => {
  const auth = new FakeAuth();
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: Auth, useValue: auth }],
  });
  const nav = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  const f = TestBed.createComponent(LoginPage);
  await f.whenStable();
  const el = f.nativeElement as HTMLElement;
  el.querySelector<HTMLButtonElement>('tb-button button')?.click();
  await f.whenStable();
  expect(el.querySelector('[role=alert]')?.textContent).toBe('login.fillBoth');
  const [mail, pass] = Array.from(el.querySelectorAll('input'));
  mail.value = ' a@b.c ';
  mail.dispatchEvent(new Event('input'));
  pass.value = 'secret';
  pass.dispatchEvent(new Event('input'));
  el.querySelector<HTMLButtonElement>('tb-button button')?.click();
  await f.whenStable();
  expect(auth.signInWithPassword).toHaveBeenCalledWith('a@b.c', 'secret');
  expect(nav).toHaveBeenCalledWith('/expenses');
});
