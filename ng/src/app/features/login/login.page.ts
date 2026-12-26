/* Sign-in and sign-up: e-mail and password, or Google; a new account says whether it is a driver or a dispatcher;
   «forgot password» sends the e-mail (as the old app). After signing in the app opens the screen asked for. */
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Auth, type Role } from '../../core/auth';
import { I18n, LANGS, type Lang } from '../../core/i18n';
import { Button } from '../../shared/button/button';
import { Card } from '../../shared/card/card';
import { Chips, type Chip } from '../../shared/chips/chips';
import { Field } from '../../shared/field/field';
import { TPipe } from '../../shared/pipes/t.pipe';
import { loginError } from './login-errors';

const MIN_PASSWORD = 6;

@Component({
  selector: 'tb-login-page',
  templateUrl: './login.page.html',
  styleUrl: './login.page.css',
  imports: [FormsModule, Card, Field, Button, Chips, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginPage {
  private readonly auth = inject(Auth);
  private readonly i18n = inject(I18n);
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly busy = signal(false);
  /** a translation key: what went wrong, or what happens next */
  protected readonly msg = signal('');
  protected readonly ok = signal(false);
  protected readonly mode = signal<'in' | 'up'>('in');
  protected readonly role = signal<Role>('driver');
  protected readonly langs = LANGS;
  protected readonly lang = this.i18n.lang;
  protected readonly roles = computed<Chip[]>(() => [
    { value: 'driver', label: this.i18n.t('login.driver'), icon: '🚐' },
    { value: 'logist', label: this.i18n.t('login.logist'), icon: '📦' },
  ]);

  constructor() {
    const router = inject(Router);
    effect(() => {
      if (this.auth.user()) void router.navigateByUrl('/status');
    });
  }

  protected setLang(v: string): void {
    if (v !== this.lang) this.i18n.setLang(v as Lang);
  }
  protected setRole(v: string): void {
    this.role.set(v === 'logist' ? 'logist' : 'driver');
  }
  protected flip(): void {
    this.mode.update((m) => (m === 'in' ? 'up' : 'in'));
    this.msg.set('');
  }

  protected async go(): Promise<void> {
    const e = this.email().trim(),
      p = this.password();
    if (!e || !p) return this.say('login.fillBoth');
    if (this.mode() === 'up' && p.length < MIN_PASSWORD) return this.say('login.short');
    if (this.mode() === 'in') return this.run(() => this.auth.signInWithPassword(e, p));
    await this.run(async () => {
      const r = await this.auth.signUp(e, p, this.role());
      if (r === 'exists') {
        this.mode.set('in');
        this.say('login.exists');
      } else if (r === 'confirm') {
        this.mode.set('in');
        this.say('login.confirm', true);
      }
    });
  }

  protected async forgot(): Promise<void> {
    const e = this.email().trim();
    if (!e) return this.say('login.needEmail');
    await this.run(async () => {
      await this.auth.resetPassword(e);
      this.say('login.resetSent', true);
    });
  }

  protected google(): Promise<void> {
    return this.run(() =>
      this.auth.signInWithGoogle(this.mode() === 'up' ? this.role() : undefined),
    );
  }

  private say(key: string, ok = false): void {
    this.msg.set(key);
    this.ok.set(ok);
  }

  private async run(fn: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.say('');
    try {
      await fn();
    } catch (e) {
      const k = loginError(e);
      if (k) this.say(k);
    } finally {
      this.busy.set(false);
    }
  }
}
