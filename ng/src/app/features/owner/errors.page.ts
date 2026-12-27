/* 🐞 Errors users ran into (owner only): what, on which screen, how many people; copy for Claude, mark as fixed. */
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ErrorReports } from '../../core/error-reports';
import { I18n } from '../../core/i18n';
import { type AppError, errorsText } from '../../lib/error-report';
import { Links } from '../../platform/links';
import { Button } from '../../shared/button/button';
import { Card } from '../../shared/card/card';
import { Dialogs } from '../../shared/dialog/dialogs';
import { TPipe } from '../../shared/pipes/t.pipe';

@Component({
  selector: 'tb-owner-errors',
  imports: [RouterLink, Button, Card, TPipe],
  templateUrl: './errors.page.html',
  styleUrl: './owner.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ErrorsPage {
  private readonly reports = inject(ErrorReports);
  private readonly i18n = inject(I18n);
  private readonly links = inject(Links);
  private readonly dialogs = inject(Dialogs);
  protected readonly list = signal<AppError[] | null>(null);
  protected readonly err = signal('');
  protected readonly msg = signal('');

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      this.list.set(await this.reports.list());
    } catch {
      this.err.set('own.fail');
    }
  }
  protected when(iso: string): string {
    return new Date(iso).toLocaleString(this.i18n.locale, {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  protected async copy(): Promise<void> {
    const text = errorsText(this.i18n.t('own.er.head'), this.list() ?? []);
    if (await this.links.copy(text)) return this.msg.set('own.copied');
    await this.dialogs.prompt({
      title: this.i18n.t('own.copyHand'),
      placeholder: '',
      value: text,
      ok: 'OK',
      cancel: this.i18n.t('upd.close'),
    });
  }
  protected async fixed(x: AppError): Promise<void> {
    try {
      await this.reports.fixed(x.sig);
      this.list.update((l) => (l ?? []).filter((y) => y.sig !== x.sig));
    } catch {
      this.msg.set('own.fail');
    }
  }
}
