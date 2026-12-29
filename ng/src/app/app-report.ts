/* 🚩 «Report»: a user tells the owner about a load, a message or a person (Google Play asks for this wherever
   people meet each other). It lands in the owner's inbox, next to the ideas. */
import { Injectable, inject } from '@angular/core';
import { Account } from './core/account';
import { I18n } from './core/i18n';
import { Toasts } from './core/toasts';
import { Dialogs } from './shared/dialog/dialogs';

/** the reason as the owner reads it → the translation key of its button */
const REASONS = { spam: 'rep.spam', abuse: 'rep.abuse', danger: 'rep.danger', other: 'rep.other' };

/** «🚩 Report: spam – load 12, Spedition XY» */
export const reportText = (reason: string, what: string): string =>
  `🚩 Report: ${reason} – ${what}`;

@Injectable({ providedIn: 'root' })
export class AppReport {
  private readonly account = inject(Account);
  private readonly dialogs = inject(Dialogs);
  private readonly i18n = inject(I18n);
  private readonly toasts = inject(Toasts);

  /** what = whom or what it is about, for the owner; page = where it was sent from */
  async ask(what: string, page: string): Promise<void> {
    const reason = await this.dialogs.choose({
      icon: '🚩',
      title: this.i18n.t('rep.title'),
      text: this.i18n.t('rep.text'),
      cancel: this.i18n.t('common.cancel'),
      choices: Object.entries(REASONS).map(([value, key]) => ({ value, label: this.i18n.t(key) })),
    });
    if (!reason) return;
    try {
      await this.account.sendIdea(reportText(reason, what), page, 'angular');
      this.toasts.show('rep.sent');
    } catch {
      this.toasts.show('rep.failed');
    }
  }
}
