/* 📨 Invite people (a link with my code, and how many came), and for the app owner the driver / dispatcher switch. */
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Auth } from '../../../core/auth';
import { APP_CONFIG } from '../../../core/config';
import { I18n } from '../../../core/i18n';
import { MeService } from '../../../core/me';
import { Toasts } from '../../../core/toasts';
import { Links } from '../../../platform/links';
import { Card } from '../../../shared/card/card';
import { Chips, type Chip } from '../../../shared/chips/chips';
import { Dialogs } from '../../../shared/dialog/dialogs';
import { TPipe } from '../../../shared/pipes/t.pipe';

/** the invite code is the start of the user id, as in the old app */
const REF_LEN = 8;
type Role = 'driver' | 'logist';

@Component({
  selector: 'tb-people-card',
  imports: [Card, Chips, TPipe],
  templateUrl: './people-card.html',
  styleUrl: './profile.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PeopleCard {
  private readonly meService = inject(MeService);
  private readonly i18n = inject(I18n);
  private readonly links = inject(Links);
  private readonly dialogs = inject(Dialogs);
  private readonly toasts = inject(Toasts);
  private readonly cfg = inject(APP_CONFIG);
  private readonly user = inject(Auth).user;
  protected readonly me = this.meService.me;
  protected readonly canSwitch = this.meService.canSwitchRole;
  protected readonly stats = signal<{ n: number; active?: number } | null>(null);
  protected readonly roles = computed<Chip[]>(() =>
    (['driver', 'logist'] as const).map((v) => ({
      value: v,
      label: this.i18n.t('profile.role.' + v),
    })),
  );

  constructor() {
    void this.meService.refStats().then(
      (s) => this.stats.set(s),
      () => null,
    );
  }

  protected async invite(): Promise<void> {
    const id = this.user()?.id;
    if (!id) return;
    const base = (this.cfg.linkBaseUrl || this.cfg.publicBaseUrl).replace(/\/$/, '');
    const url = base + '/?ref=' + id.slice(0, REF_LEN),
      text = this.i18n.t(this.me()?.role === 'logist' ? 'profile.inviteLg' : 'profile.inviteDr');
    if (!(await this.links.share('TB Transport', text, url).catch(() => false))) {
      await this.links.copy(text + '\n' + url);
      this.toasts.show('cab.share.copied');
    }
  }

  protected async setRole(v: string): Promise<void> {
    const r = v as Role;
    if (r === (this.me()?.role ?? 'driver')) return;
    const ok = await this.dialogs.confirm({
      icon: '🔁',
      title: this.i18n.t(r === 'logist' ? 'profile.toLogist' : 'profile.toDriver'),
      text: this.i18n.t(r === 'logist' ? 'profile.toLogistText' : 'profile.toDriverText'),
      ok: this.i18n.t('profile.switch'),
      cancel: this.i18n.t('common.cancel'),
    });
    if (!ok) return;
    try {
      await this.meService.setRole(r);
    } catch {
      this.toasts.show('profile.switchFail');
    }
  }
}
