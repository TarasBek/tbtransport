/* 🔄 «Is there a newer Android app?» – asked from the Cabinet or by tapping an update notification. */
import { Injectable, inject } from '@angular/core';
import { I18n } from './core/i18n';
import { Updates } from './core/updates';
import { Links } from './platform/links';
import { Dialogs } from './shared/dialog/dialogs';

@Injectable({ providedIn: 'root' })
export class AppUpdate {
  private readonly updates = inject(Updates);
  private readonly dialogs = inject(Dialogs);
  private readonly links = inject(Links);
  private readonly i18n = inject(I18n);

  /** known = the version a notification announced (then GitHub is not asked) */
  async check(known = 0): Promise<void> {
    const t = this.i18n.t.bind(this.i18n);
    if (this.updates.fromPlay) return this.play();
    let v: { mine: number; latest: number };
    try {
      v = known ? { mine: await this.updates.mine(), latest: known } : await this.updates.check();
    } catch {
      if (
        await this.dialogs.confirm({
          icon: '🔄',
          title: t('upd.failTitle'),
          text: t('upd.failText'),
          ok: t('upd.download'),
          cancel: t('upd.close'),
        })
      )
        this.links.open(this.updates.url);
      return;
    }
    if (v.latest && v.mine && v.latest <= v.mine) {
      await this.dialogs.confirm({
        icon: '✅',
        title: t('upd.latestTitle'),
        text: t('upd.latestText', { v: v.mine }),
        ok: 'OK',
        cancel: t('upd.close'),
      });
      return;
    }
    const go = await this.dialogs.confirm({
      icon: '🔄',
      title: t('upd.newTitle', { v: v.latest }),
      text: t('upd.newText', { v: v.mine || '?' }),
      ok: t('upd.install'),
      cancel: t('upd.later'),
    });
    if (go) this.links.open(this.updates.url);
  }

  private async play(): Promise<void> {
    const go = await this.dialogs.confirm({
      icon: '🔄',
      title: this.i18n.t('upd.playTitle'),
      text: this.i18n.t('upd.playText'),
      ok: this.i18n.t('upd.playOpen'),
      cancel: this.i18n.t('upd.close'),
    });
    if (go) this.links.open(this.updates.url);
  }
}
