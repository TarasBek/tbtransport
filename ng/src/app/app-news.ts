/* 🆕 «What's new» once after an update (lib/news.ts), before anything else is asked; and the owner's «new idea». */
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { I18n } from './core/i18n';
import { Owner } from './core/owner';
import { freshNews, NEWS } from './lib/news';
import { Dialogs } from './shared/dialog/dialogs';

const SEEN_KEY = 'tb_news_seen';

@Injectable({ providedIn: 'root' })
export class AppNews {
  private readonly dialogs = inject(Dialogs);
  private readonly i18n = inject(I18n);

  async show(logist: boolean): Promise<void> {
    let seen: string | null;
    try {
      seen = localStorage.getItem(SEEN_KEY);
    } catch {
      return; /* why: without storage it would show on every start */
    }
    const fresh = freshNews(NEWS, seen, logist);
    if (!fresh.length) return;
    localStorage.setItem(SEEN_KEY, fresh[0].id);
    const t = this.i18n.t.bind(this.i18n);
    await this.dialogs.confirm({
      icon: '🆕',
      title: t('news.title'),
      text: fresh.flatMap((n) => n.items.map((k) => t(k))).join('\n\n'),
      ok: 'OK',
      cancel: t('upd.close'),
    });
  }
}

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
