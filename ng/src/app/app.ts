/* The app shell: the current screen, the bottom menu, messages and confirm windows. */
import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { Auth } from './core/auth';
import { Backup } from './core/backup';
import { I18n } from './core/i18n';
import { MeService } from './core/me';
import { BackButton } from './platform/back-button';
import { DialogHost } from './shared/dialog/dialog-host';
import { Tabs, type TabItem } from './shared/tabs/tabs';
import { ToastHost } from './shared/toast/toast-host';

/* screens that moved have a route; the others still open the old page next to the new app */
const MENU: readonly (Omit<TabItem, 'label'> & { key: string })[] = [
  { id: 'status', key: 'nav.status', icon: 'truck', route: '/status' },
  { id: 'trips', key: 'nav.trips', icon: 'trips', route: '/trips' },
  { id: 'expenses', key: 'nav.expenses', icon: 'receipt', route: '/expenses' },
  { id: 'planner', key: 'nav.planner', icon: 'map', route: '/planner' },
  { id: 'loads', key: 'nav.loads', icon: 'box', route: '/loads' },
  { id: 'cabinet', key: 'nav.cabinet', icon: 'user', route: '/cabinet' },
];
const NO_MENU = ['/login', '/showcase'];
/** a dispatcher has only loads and the cabinet, as in the old app */
const LOGIST_MENU = ['loads', 'cabinet'];
/** the weekly copy waits until the app has settled (as the old app) */
const BACKUP_AFTER_MS = 9000;

@Component({
  selector: 'tb-root',
  templateUrl: './app.html',
  styleUrl: './app.css',
  imports: [RouterOutlet, Tabs, ToastHost, DialogHost],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly i18n = inject(I18n);
  private readonly url = toSignal(
    inject(Router).events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: '' },
  );
  private readonly me = inject(MeService);
  private readonly router = inject(Router);
  private readonly logist = computed(() => this.me.me()?.role === 'logist');
  protected readonly menu = computed(() =>
    MENU.filter((m) => !this.logist() || LOGIST_MENU.includes(m.id)).map((m) => ({
      ...m,
      label: this.i18n.t(m.key),
    })),
  );
  protected readonly active = computed(
    () => MENU.find((m) => m.route && this.url().startsWith(m.route))?.id ?? '',
  );
  /** Loads use the whole width of a computer screen (as the old app) */
  protected readonly wide = computed(() => this.url().startsWith('/loads'));
  protected readonly showMenu = computed(() => !NO_MENU.some((u) => this.url().startsWith(u)));

  constructor() {
    inject(BackButton);
    const user = inject(Auth).user;
    const backup = inject(Backup);
    let backupTimer: ReturnType<typeof setTimeout> | undefined;
    effect(() => {
      if (!user()) return;
      void this.me.load().catch(() => null);
      clearTimeout(backupTimer);
      /* a dispatcher keeps no trips or expenses: no copy */
      backupTimer = setTimeout(() => {
        if (!this.logist()) void backup.auto();
      }, BACKUP_AFTER_MS);
    });
    /* a dispatcher who lands on a driver's screen goes to the loads */
    effect(() => {
      const id = this.active();
      if (this.logist() && id && !LOGIST_MENU.includes(id))
        void this.router.navigateByUrl('/loads');
    });
  }
}
