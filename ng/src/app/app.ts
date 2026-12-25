/* The app shell: the current screen, the bottom menu, messages and confirm windows. */
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { I18n } from './core/i18n';
import { BackButton } from './platform/back-button';
import { DialogHost } from './shared/dialog/dialog-host';
import { Tabs, type TabItem } from './shared/tabs/tabs';
import { ToastHost } from './shared/toast/toast-host';

/* screens that moved have a route; the others still open the old page next to the new app */
const MENU: readonly (Omit<TabItem, 'label'> & { key: string })[] = [
  { id: 'status', key: 'nav.status', icon: 'truck', href: '../status.html' },
  { id: 'trips', key: 'nav.trips', icon: 'trips', href: '../fahrtenbuch.html' },
  { id: 'expenses', key: 'nav.expenses', icon: 'receipt', route: '/expenses' },
  { id: 'planner', key: 'nav.planner', icon: 'map', href: '../planer.html' },
  { id: 'loads', key: 'nav.loads', icon: 'box', href: '../loads.html' },
  { id: 'cabinet', key: 'nav.cabinet', icon: 'user', href: '../index.html' },
];
const NO_MENU = ['/login', '/showcase'];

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
  protected readonly menu = MENU.map((m) => ({ ...m, label: this.i18n.t(m.key) }));
  protected readonly active = computed(
    () => MENU.find((m) => m.route && this.url().startsWith(m.route))?.id ?? '',
  );
  protected readonly showMenu = computed(() => !NO_MENU.some((u) => this.url().startsWith(u)));

  constructor() {
    inject(BackButton);
  }
}
