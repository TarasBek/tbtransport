/* Sign-in: e-mail and password, or Google. After signing in the app opens the screen asked for. */
import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Auth } from '../../core/auth';
import { Button } from '../../shared/button/button';
import { Card } from '../../shared/card/card';
import { Field } from '../../shared/field/field';
import { TPipe } from '../../shared/pipes/t.pipe';

@Component({
  selector: 'tb-login-page',
  templateUrl: './login.page.html',
  styleUrl: './login.page.css',
  imports: [FormsModule, Card, Field, Button, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginPage {
  private readonly auth = inject(Auth);
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  constructor() {
    const router = inject(Router);
    effect(() => {
      if (this.auth.user()) void router.navigateByUrl('/expenses');
    });
  }

  protected async withPassword(): Promise<void> {
    if (!this.email() || !this.password()) return this.error.set('login.fillBoth');
    await this.run(() => this.auth.signInWithPassword(this.email().trim(), this.password()));
  }

  protected google(): Promise<void> {
    return this.run(() => this.auth.signInWithGoogle());
  }

  private async run(fn: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      await fn();
    } catch {
      this.error.set('login.failed');
    } finally {
      this.busy.set(false);
    }
  }
}
