/* 💡 The owner's «new idea» alert. */
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { I18n } from './core/i18n';
import { Owner } from './core/owner';
import { Dialogs } from './shared/dialog/dialogs';

/** 💡 the owner hears about a new idea at once, wherever he is in the app */
@Injectable({ providedIn: 'root' })
export class AppIdeas {
  private readonly owner = inject(Owner);
  private readonly dialogs = inject(Dialogs);
  private readonly i18n = inject(I18n);
  private readonly router = inject(Router);

  async start(me: string): Promise<void> {
    if (!(await this.owner.isOwner().catch(() => false))) return;
    this.owner.watchIdeas(me, (email) => void this.tell(email));
  }

  private async tell(email: string): Promise<void> {
    const t = this.i18n.t.bind(this.i18n);
    const go = await this.dialogs.confirm({
      icon: '💡',
      title: email ? t('own.newIdeaFrom', { who: email }) : t('own.newIdea'),
      ok: t('own.look'),
      cancel: t('upd.close'),
    });
    if (go) void this.router.navigateByUrl('/cabinet/inbox');
  }
}
