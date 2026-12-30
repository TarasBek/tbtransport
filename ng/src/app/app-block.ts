/* 🚫 «Block»: asks once, then the two people have nothing more to do with each other on the loads exchange
   (Google Play asks for this next to «Report»). Undone in the Cabinet → Profile. */
import { Injectable, inject } from '@angular/core';
import { Blocks } from './core/blocks';
import { errorCode } from './core/errors';
import { I18n } from './core/i18n';
import { Toasts } from './core/toasts';
import { Dialogs } from './shared/dialog/dialogs';

/** why it did not work, as a translation key; an agreed trip has to be finished first */
export const blockError = (code: string): string =>
  code.includes('running_load') ? 'blk.running' : 'loads.err.other';

@Injectable({ providedIn: 'root' })
export class AppBlock {
  private readonly blocks = inject(Blocks);
  private readonly dialogs = inject(Dialogs);
  private readonly i18n = inject(I18n);
  private readonly toasts = inject(Toasts);

  /** → true when the person is blocked now. driver: only when a dispatcher blocks */
  async ask(name: string, load: string, driver: string | null): Promise<boolean> {
    const yes = await this.dialogs.confirm({
      icon: '🚫',
      title: this.i18n.t('blk.title', { name }),
      text: this.i18n.t('blk.text'),
      ok: this.i18n.t('blk.btn'),
      cancel: this.i18n.t('common.cancel'),
      danger: true,
    });
    if (!yes) return false;
    try {
      await this.blocks.block(load, driver);
      this.toasts.show('blk.done');
      return true;
    } catch (e) {
      this.toasts.show(blockError(errorCode(e)));
      return false;
    }
  }
}
