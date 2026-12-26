/* 🔑 Where the e-mail links land (reset.html → #/reset): «forgot password» asks for a new one;
   the sign-up confirmation says the address is confirmed. Then into the app. */
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Auth } from '../../core/auth';
import { mailLinkOf } from '../../lib/app-links';
import { Button } from '../../shared/button/button';
import { Card } from '../../shared/card/card';
import { Field } from '../../shared/field/field';
import { TPipe } from '../../shared/pipes/t.pipe';

/** reset.html keeps what the link brought here (its ?… and #…) */
export const MAIL_LINK_KEY = 'tb_mail_link';
const MIN_PASSWORD = 6;
type Step = 'wait' | 'form' | 'confirmed' | 'changed' | 'used' | 'usedSignup';

@Component({
  selector: 'tb-reset-page',
  templateUrl: './reset.page.html',
  styleUrl: './reset.page.css',
  imports: [Card, Field, Button, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResetPage {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  protected readonly step = signal<Step>('wait');
  protected readonly msg = signal('');
  protected readonly busy = signal(false);

  constructor() {
    const link = mailLinkOf(sessionStorage.getItem(MAIL_LINK_KEY));
    sessionStorage.removeItem(MAIL_LINK_KEY);
    void this.auth.openMailLink(link).then(
      (ok) =>
        this.step.set(
          ok ? (link.recovery ? 'form' : 'confirmed') : link.recovery ? 'used' : 'usedSignup',
        ),
      () => this.step.set(link.recovery ? 'used' : 'usedSignup'),
    );
  }

  protected async save(p1: string, p2: string): Promise<void> {
    if (p1.length < MIN_PASSWORD) return this.msg.set('login.short');
    if (p1 !== p2) return this.msg.set('reset.differ');
    this.busy.set(true);
    try {
      await this.auth.setPassword(p1);
      this.step.set('changed');
    } catch {
      this.msg.set('login.error');
    } finally {
      this.busy.set(false);
    }
  }

  protected openApp(): void {
    void this.router.navigateByUrl('/status');
  }
}
