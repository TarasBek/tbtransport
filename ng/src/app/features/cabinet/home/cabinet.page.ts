/* 👤 Cabinet: the profile, the cadence, analytics, groups, sharing the status, Excel, parts, settings, an idea for the developer. */
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Account } from '../../../core/account';
import { Auth } from '../../../core/auth';
import { DocsStore } from '../../../core/docs-store';
import { Drive } from '../../../core/drive';
import { errorCode, isNetworkError } from '../../../core/errors';
import { I18n, LANGS, type Lang } from '../../../core/i18n';
import { MeService } from '../../../core/me';
import { NavChoice } from '../../../core/nav-app';
import { StatusStore } from '../../../core/status-store';
import { Theme, type ThemePref } from '../../../core/theme';
import { analyticsData, range, sum } from '../../../lib/analytics';
import { formatEur0 } from '../../../lib/money';
import { NAV_APPS } from '../../../lib/planner/nav';
import { AppUpdate } from '../../../app-update';
import { Device } from '../../../platform/device';
import { Links } from '../../../platform/links';
import { Push, type PushState } from '../../../platform/push';
import { Button } from '../../../shared/button/button';
import { Dialogs } from '../../../shared/dialog/dialogs';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { CadenceCard } from '../cadences/cadence-card';
import { OwnerHero } from '../owner-box/owner-hero';
import { OwnerSummary } from '../owner-box/owner-summary';
import { OwnerTiles } from '../owner-box/owner-tiles';

const THEME_ICONS = [
  ['light', '☀️'],
  ['auto', '📱'],
  ['dark', '🌙'],
] as const;

@Component({
  selector: 'tb-cabinet-page',
  templateUrl: './cabinet.page.html',
  styleUrl: './cabinet.page.css',
  imports: [RouterLink, Button, TPipe, CadenceCard, OwnerHero, OwnerTiles],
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
  private readonly appUpdate = inject(AppUpdate);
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
  /** ☀️ · 📱 · 🌙 in one small switch, as in the old app; the full name is the button's label */
  protected readonly themes = computed(() =>
    THEME_ICONS.map(([v, icon]) => ({ value: v, icon, label: this.i18n.t('theme.' + v) })),
  );
  protected readonly owner = inject(OwnerSummary);
  protected readonly nav = inject(NavChoice);
  protected readonly navApps = NAV_APPS;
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
    void this.owner.load();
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

  protected checkUpdate(): void {
    void this.appUpdate.check();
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
