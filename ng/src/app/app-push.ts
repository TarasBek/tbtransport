/* 🔔 Notifications in the Android app (as the old app): the phone's key is saved, the phone is asked once
   (5 s after start), and a tapped notification opens its screen – also when the tap came just before a reload. */
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AppUpdate } from './app-update';
import { I18n } from './core/i18n';
import { PushTokens } from './core/push-tokens';
import { KEYS, LocalSettings } from './core/storage';
import { pushGo, type PushData } from './lib/app-links';
import { Device } from './platform/device';
import { Push } from './platform/push';
import { Dialogs } from './shared/dialog/dialogs';

const PENDING = 'tb_push_pending';
const ASKED = 'tb_push_asked';
/** a tap is still worth opening for 3 minutes */
const PENDING_MS = 180_000;

@Injectable({ providedIn: 'root' })
export class AppPush {
  private readonly push = inject(Push);
  private readonly tokens = inject(PushTokens);
  private readonly device = inject(Device);
  private readonly router = inject(Router);
  private readonly dialogs = inject(Dialogs);
  private readonly i18n = inject(I18n);
  private readonly ls = inject(LocalSettings);
  private readonly update = inject(AppUpdate);

  async start(): Promise<void> {
    if (!this.device.native) return;
    await this.push.listen(
      (t) =>
        void this.device
          .build()
          .then((b) => this.tokens.save(t, b))
          .catch(() => undefined),
      (d) => {
        localStorage.setItem(PENDING, JSON.stringify({ d, t: Date.now() }));
        void this.open(d);
      },
    );
    this.runPending();
  }

  /** registers when allowed; asks once when the phone has not been asked yet */
  async setup(): Promise<void> {
    if ((await this.push.state()) === 'granted') {
      await this.push.enable();
      return;
    }
    if (!(await this.push.canAsk()) || localStorage.getItem(ASKED) === '1') return;
    localStorage.setItem(ASKED, '1');
    const t = this.i18n.t.bind(this.i18n);
    if (
      await this.dialogs.confirm({
        icon: '🔔',
        title: t('push.askTitle'),
        text: t('push.askText'),
        ok: t('push.askOk'),
        cancel: t('push.askLater'),
      })
    )
      await this.push.enable();
  }

  private runPending(): void {
    try {
      const p = JSON.parse(localStorage.getItem(PENDING) ?? 'null') as {
        d: PushData;
        t: number;
      } | null;
      if (p && Date.now() - p.t < PENDING_MS) void this.open(p.d);
      else localStorage.removeItem(PENDING);
    } catch {
      localStorage.removeItem(PENDING); /* a broken note: forget it */
    }
  }

  private async open(d: PushData): Promise<void> {
    localStorage.removeItem(PENDING);
    const go = pushGo(d);
    if (!go) return;
    if ('update' in go) return this.update.check(go.update);
    if (go.view) this.ls.set(KEYS.loadsView, go.view);
    await this.router.navigateByUrl(go.route);
  }
}
