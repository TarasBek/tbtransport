/* 👤 Cabinet: the profile, analytics, groups, sharing the status, Excel, parts, settings, an idea for the developer. */
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Account } from '../../../core/account';
import { Auth } from '../../../core/auth';
import { DocsStore } from '../../../core/docs-store';
import { Drive } from '../../../core/drive';
import { errorCode, isNetworkError } from '../../../core/errors';
import { I18n, LANGS, type Lang } from '../../../core/i18n';
import { MeService } from '../../../core/me';
import { StatusStore } from '../../../core/status-store';
import { Theme, type ThemePref } from '../../../core/theme';
import { analyticsData, range, sum } from '../../../lib/analytics';
import { formatEur0 } from '../../../lib/money';
import { APK_URL, Updates } from '../../../core/updates';
import { Device } from '../../../platform/device';
import { Links } from '../../../platform/links';
import { Push, type PushState } from '../../../platform/push';
import { Button } from '../../../shared/button/button';
import { Card } from '../../../shared/card/card';
import { Chips, type Chip } from '../../../shared/chips/chips';
import { Dialogs } from '../../../shared/dialog/dialogs';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { OwnerBox } from '../owner-box/owner-box';

@Component({
  selector: 'tb-cabinet-page',
  templateUrl: './cabinet.page.html',
  styleUrl: './cabinet.page.css',
  imports: [RouterLink, Card, Chips, Button, TPipe, OwnerBox],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CabinetPage {
  private readonly i18n = inject(I18n);
  private readonly account = inject(Account);
  private readonly dialogs = inject(Dialogs);
  private readonly links = inject(Links);
  private readonly push = inject(Push);
  private readonly drive = inject(Drive);
  private readonly statusStore = inject(StatusStore);
  private readonly updates = inject(Updates);
  /** «check for updates» only inside the Android app */
  protected readonly native = inject(Device).native;
  protected readonly theme = inject(Theme);
  protected readonly user = inject(Auth).user;
  protected readonly me = inject(MeService).me;
  private readonly trips = inject(DocsStore).list('fahrtenbuch');
  private readonly exps = inject(DocsStore).list('ausgaben');

  protected readonly initial = computed(() =>
    (this.me()?.name || this.user()?.email || '?')[0].toUpperCase(),
  );
  protected readonly themes = computed<Chip[]>(() =>
    (['light', 'auto', 'dark'] as const).map((v) => ({
      value: v,
      label: this.i18n.t('theme.' + v),
    })),
  );
  protected readonly langs = LANGS;
  protected readonly lang = this.i18n.lang;
  protected readonly profit = computed(() => {
    const D = analyticsData(this.trips.rows() ?? [], this.exps.rows() ?? []),
      r = range('m', 0),
      s = sum(D, r.a, r.b);
    return s.trips.length || s.exps.length ? formatEur0(s.profit, this.i18n.locale) : '';
  });
  protected readonly pushState = signal<PushState | null>(null);
  protected readonly driveOn = signal<boolean | null>(null);
  protected readonly settingsOpen = signal(false);
  protected readonly ideaOpen = signal(false);
  protected readonly idea = signal('');
  protected readonly ideaMsg = signal<{
    key: string;
    params?: Record<string, string>;
    ok?: boolean;
  } | null>(null);

  constructor() {
    inject(MeService)
      .load()
      .catch(() => null);
    void this.push.state().then((s) => this.pushState.set(s));
    this.drive
      .status()
      .then((s) => this.driveOn.set(s.configured ? !!s.connected : null))
      .catch(() => this.driveOn.set(null));
  }

  protected setTheme(v: string): void {
    this.theme.set(v as ThemePref);
  }

  protected setLang(v: string): void {
    if (v !== this.lang) this.i18n.setLang(v as Lang);
  }

  protected async enablePush(): Promise<void> {
    const s = await this.push.enable();
    this.pushState.set(s);
    if (s !== 'granted')
      await this.dialogs.confirm({
        icon: '🔔',
        title: this.i18n.t('cab.push.title'),
        text: this.i18n.t('cab.push.' + s),
        ok: 'OK',
        cancel: this.i18n.t('common.cancel'),
      });
  }

  protected async toggleDrive(): Promise<void> {
    const t = this.i18n.t.bind(this.i18n);
    if (this.driveOn()) {
      if (
        !(await this.dialogs.confirm({
          icon: '📁',
          title: t('cab.drive.onTitle'),
          text: t('cab.drive.onText'),
          ok: t('cab.drive.disconnect'),
          cancel: t('common.cancel'),
          danger: true,
        }))
      )
        return;
      await this.drive.disconnect();
      return this.driveOn.set(false);
    }
    if (
      await this.dialogs.confirm({
        icon: '📁',
        title: t('receipts.connectTitle'),
        text: t('receipts.connectText'),
        ok: t('receipts.connect'),
        cancel: t('common.cancel'),
      })
    )
      this.links.open(await this.drive.connectUrl());
  }

  /** the newest Android app on GitHub against this phone's; installing goes over the old one, data stays */
  protected async checkUpdate(): Promise<void> {
    const t = this.i18n.t.bind(this.i18n);
    let v: { mine: number; latest: number };
    try {
      v = await this.updates.check();
    } catch {
      const go = await this.dialogs.confirm({
        icon: '🔄',
        title: t('upd.failTitle'),
        text: t('upd.failText'),
        ok: t('upd.download'),
        cancel: t('upd.close'),
      });
      if (go) this.links.open(APK_URL);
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
    if (go) this.links.open(APK_URL);
  }

  /** the status link through the phone's share menu (always English for logists) */
  protected async shareStatus(): Promise<void> {
    if (!this.statusStore.link()) await this.statusStore.load().catch(() => undefined);
    const url = this.statusStore.link(),
      text = 'My status and available dates (updated automatically):';
    if (!(await this.links.share('My status – TB Transport', text, url).catch(() => false))) {
      await this.links.copy(text + '\n' + url);
      await this.dialogs.confirm({
        icon: '🔗',
        title: this.i18n.t('cab.share.copied'),
        text: url,
        ok: 'OK',
        cancel: this.i18n.t('common.cancel'),
      });
    }
  }

  protected async sendIdea(): Promise<void> {
    const text = this.idea().trim();
    if (text.length < 3) return this.ideaMsg.set({ key: 'cab.idea.short' });
    this.ideaMsg.set({ key: 'common.loading' });
    try {
      await this.account.sendIdea(text, 'cabinet', 'angular');
      this.idea.set('');
      this.ideaMsg.set({ key: 'cab.idea.sent', ok: true });
    } catch (e) {
      this.ideaMsg.set(
        isNetworkError(e)
          ? { key: 'cab.idea.offline' }
          : { key: 'expenses.msg.failed', params: { code: errorCode(e) } },
      );
    }
  }
}
