import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { signal } from '@angular/core';
import { Auth, type SignUp, type User } from '../../core/auth';
import { LoginPage } from './login.page';
import { loginError } from './login-errors';

class FakeAuth extends Auth {
  readonly user = signal<User | null | undefined>(null);
  signInWithPassword = vi.fn(async () => this.user.set({ id: 'u', email: 'a@b.c' }));
  signInWithGoogle = vi.fn(async () => undefined);
  signUp = vi.fn(async (): Promise<SignUp> => 'confirm');
  resetPassword = vi.fn(async () => undefined);
  openMailLink = vi.fn(async () => true);
  setPassword = vi.fn(async () => undefined);
  signOut = vi.fn(async () => undefined);
}

function setup() {
  const auth = new FakeAuth();
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: Auth, useValue: auth }],
  });
  const nav = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  const f = TestBed.createComponent(LoginPage);
  const el = f.nativeElement as HTMLElement;
  const type = (mail: string, pass: string) => {
    const [m, p] = Array.from(el.querySelectorAll('input'));
    m.value = mail;
    m.dispatchEvent(new Event('input'));
    p.value = pass;
    p.dispatchEvent(new Event('input'));
  };
  const submit = () => el.querySelector<HTMLButtonElement>('form tb-button button')?.click();
  return { auth, nav, f, el, type, submit };
}

test('signing in with e-mail and password opens the status', async () => {
  const { auth, nav, f, el, type, submit } = setup();
  await f.whenStable();
  submit();
  await f.whenStable();
  expect(el.querySelector('[role=alert]')?.textContent).toBe('login.fillBoth');
  type(' a@b.c ', 'secret');
  submit();
  await f.whenStable();
  expect(auth.signInWithPassword).toHaveBeenCalledWith('a@b.c', 'secret');
  expect(nav).toHaveBeenCalledWith('/status');
});

test('a new account as a dispatcher asks to confirm the e-mail', async () => {
  const { auth, f, el, type, submit } = setup();
  await f.whenStable();
  el.querySelector<HTMLButtonElement>('[data-x=flip]')?.click();
  await f.whenStable();
  el.querySelectorAll<HTMLButtonElement>('[role=radio]')[1].click();
  type('n@b.c', '123');
  submit();
  await f.whenStable();
  expect(el.querySelector('[role=alert]')?.textContent).toBe('login.short');
  type('n@b.c', '123456');
  submit();
  await f.whenStable();
  expect(auth.signUp).toHaveBeenCalledWith('n@b.c', '123456', 'logist');
  expect(el.querySelector('[role=alert]')?.textContent).toBe('login.confirm');
});

test('sign-in errors say what happened', () => {
  expect(loginError(new Error('Invalid login credentials'))).toBe('login.failed');
  expect(loginError(new Error('User cancelled'))).toBe('');
  expect(loginError(new Error('old_apk'))).toBe('login.oldApk');
  expect(loginError(new Error('Failed to fetch'))).toBe('login.offline');
});
