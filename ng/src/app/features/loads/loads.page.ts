/* 📦 Loads, the driver's side: the board of open loads (filters, take, own price) and «Mine» (next step,
   documents, payment). The dispatcher's side and the documents still open the old page for now. */
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { AppBlock } from '../../app-block';
import { AppReport } from '../../app-report';
import { DocsStore } from '../../core/docs-store';
import { I18n } from '../../core/i18n';
import { LoadsStore, type Alert } from '../../core/loads-store';
import { KEYS, LocalSettings } from '../../core/storage';
import { boardItems, driverCosts, fromKey, NEXT, type Filters } from '../../lib/loads';
import { BoardMap } from './board-map/board-map';
import { type Load } from '../../lib/loads.model';
import { distanceKm, type LatLng } from '../../lib/km';
import { netOfTrip } from '../../lib/trip';
import { todayIso } from '../../lib/dates';
import { Geo } from '../../platform/geo';
import { Button } from '../../shared/button/button';
import { Chips, type Chip } from '../../shared/chips/chips';
import { TPipe } from '../../shared/pipes/t.pipe';
import { BoardCard, type BoardAction } from './board-card/board-card';
import { BoardFilters } from './board-filters/board-filters';
import { LoadFlows } from './load-flows';
import { MineCard, type MineAction } from './mine-card/mine-card';
import { NetInfo } from './net-info';
import { LoadTolls } from '../../core/load-tolls';
import { LogistView } from './logist/logist-view';
import { FleetBox } from './fleet/fleet-box';
import { MeService } from '../../core/me';
import { Background } from '../../core/background';
import { LoadOverlays } from './overlays/load-overlays';
import { BoardPrefs } from './board-prefs';

const RELOAD_MS = 60_000;

@Component({
  selector: 'tb-loads-page',
  imports: [
    Button,
    Chips,
    TPipe,
    BoardCard,
    BoardFilters,
    MineCard,
    LoadOverlays,
    LogistView,
    FleetBox,
    BoardMap,
  ],
  providers: [LoadFlows, NetInfo],
  templateUrl: './loads.page.html',
  styleUrl: './loads.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoadsPage {
  private readonly store = inject(LoadsStore);
  private readonly docs = inject(DocsStore);
  private readonly settings = inject(LocalSettings);
  private readonly prefs = inject(BoardPrefs);
  private readonly i18n = inject(I18n);
  private readonly geo = inject(Geo);
  protected readonly flows = inject(LoadFlows);
  private readonly reports = inject(AppReport);
  private readonly blocks = inject(AppBlock);
  private readonly netInfo = inject(NetInfo);
  private readonly tolls = inject(LoadTolls);
  private readonly overlays = viewChild.required(LoadOverlays);
  private readonly meService = inject(MeService);
  private readonly bg = inject(Background);
  private posAt = 0;
  /** the dispatcher sees the dispatcher's screens; null until the profile is known */
  protected readonly logist = signal<boolean | null>(null);
  protected readonly data = this.store.data;
  protected readonly error = this.store.error;
  protected readonly view = signal<'board' | 'mine'>(
    this.settings.get(KEYS.loadsView) === 'mine' ? 'mine' : 'board',
  );
  protected readonly filters = signal<Filters>(this.prefs.filters());
  protected readonly radius = signal(Number(this.settings.get(KEYS.loadsKm)) || 0);
  protected readonly pos = signal<LatLng | null>(this.prefs.lastPos());
  /** the board as a map; the cards of the tapped loading place below it */
  protected readonly mapOn = signal(this.prefs.mapOn());
  protected readonly mapSel = signal<string | null>(null);
  protected readonly shown = computed(() =>
    this.mapOn() ? this.items().filter((x) => fromKey(x.l) === this.mapSel()) : this.items(),
  );
  protected readonly open = signal<ReadonlySet<string>>(new Set());
  protected readonly alerts = signal<Alert[] | null>(null);
  protected readonly today = todayIso();

  protected readonly tabs = computed<Chip[]>(() => [
    { value: 'board', label: '📋 ' + this.i18n.t('loads.tab.board') },
    {
      value: 'mine',
      label:
        '🚐 ' +
        this.i18n.t('loads.tab.mine') +
        (this.activeCount() ? ' · ' + this.activeCount() : ''),
    },
  ]);
  protected readonly mine = computed(() => this.data()?.mine ?? []);
  protected readonly activeList = computed(() =>
    this.mine().filter((l) => ['taken', 'onway', 'loaded'].includes(l.status)),
  );
  protected readonly activeCount = computed(() => this.activeList().length);
  protected readonly done = computed(() =>
    this.mine().filter((l) => !['taken', 'onway', 'loaded'].includes(l.status)),
  );
  /** the running load that ends somewhere: offer loads back from there */
  protected readonly back = computed(
    () => this.activeList().find((l) => l.status === 'loaded') ?? this.activeList()[0] ?? null,
  );
  protected readonly items = computed(() =>
    boardItems(this.data()?.board ?? [], {
      F: this.filters(),
      R: this.radius(),
      pos: this.pos(),
      back: this.back(),
      dist: distanceKm,
    }),
  );
  private readonly costs = computed(() =>
    driverCosts(
      (this.docs.list('fahrtenbuch').rows() ?? []).map(
        (r) => r.data as { date?: string; km?: unknown },
      ),
      (this.docs.list('ausgaben').rows() ?? []).map((r) => r.data as { date?: string }),
    ),
  );

  constructor() {
    void this.start();
    const again = (): void =>
        void (document.hidden || this.logist() !== false ? undefined : this.reload()),
      t = setInterval(again, RELOAD_MS),
      off = this.store.watch(again);
    inject(DestroyRef).onDestroy(() => (off(), clearInterval(t)));
  }

  private async start(): Promise<void> {
    const me = this.meService.me() ?? (await this.meService.load().catch(() => null));
    this.logist.set(me?.role === 'logist');
    if (!this.logist()) await this.reload();
  }

  /** fresh lists; then the dispatcher of a running load sees where the driver is (every 5 minutes, app open) */
  protected async reload(): Promise<void> {
    await this.store.load();
    const running = this.activeList();
    if (this.settings.get(KEYS.nbLoads) && !running.some((l) => l.status === 'loaded'))
      await this.bg.stop(); /* delivered */
    if (!running.length || Date.now() - this.posAt < FOLLOW_MS) return;
    this.posAt = Date.now();
    const p = await this.geo.position().catch(() => null);
    if (p) await this.store.position(p[0], p[1]).catch(() => undefined); /* next time */
  }

  protected net(l: Load, d: number | null): number | null {
    const c = this.costs();
    return (
      netOfTrip(
        Number(l.price),
        l.km,
        d,
        { diesel: (c.cons / 100) * c.lp, toll: c.tollKm },
        this.tolls.of(l),
      )?.net ?? null
    );
  }
  protected unread(id: string): number {
    return (this.data()?.unread ?? []).filter((u) => u.load === id).reduce((a, u) => a + u.n, 0);
  }

  protected setView(v: string): void {
    const view = v === 'mine' ? 'mine' : 'board';
    this.view.set(view);
    this.settings.set(KEYS.loadsView, view);
  }
  protected flip(id: string): void {
    this.open.update((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }
  protected flipMap(): void {
    this.mapOn.update((v) => !v);
    this.mapSel.set(null);
    this.prefs.setMap(this.mapOn());
  }
  protected setFilters(f: Filters): void {
    this.filters.set(f);
    this.prefs.saveFilters(f);
  }
  protected async setRadius(r: number): Promise<void> {
    this.settings.set(KEYS.loadsKm, r ? String(r) : '');
    this.radius.set(r);
    if (r && !this.pos()) {
      const p = await this.geo.position().catch(() => null);
      if (p) this.savePos(p);
      else {
        this.radius.set(0);
        await this.flows.say('loads.err.gps');
      }
    }
  }

  protected async onBoard(l: Load, a: BoardAction, d: number | null): Promise<void> {
    if (a === 'net') return this.netInfo.show(l, d, this.costs(), this.tolls.of(l));
    if (a === 'reviews') return this.flows.reviews(l);
    if (a === 'report') return this.reports.ask(`load ${l.id}, ${l.company ?? ''}`, 'loads');
    if (a === 'chat') return this.overlays().open(l, 'chat');
    let ok: boolean | null = false;
    if (a === 'take') {
      ok = await this.flows.take(l);
      if (ok) this.setView('mine');
    } else if (a === 'bid') ok = await this.flows.bid(l);
    else if (a === 'cok') ok = (await this.flows.counter(l)) && (this.setView('mine'), true);
    else if (a === 'no') ok = await this.flows.decline(l);
    else if (a === 'unbid') ok = await this.flows.unbid(l);
    else if (a === 'block') ok = await this.blocks.ask(l.company ?? '', l.id, null);
    if (ok !== null) await this.store.load();
  }

  protected async onMine(l: Load, a: MineAction): Promise<void> {
    if (a === 'reviews') return this.flows.reviews(l);
    if (a === 'order' || a === 'invoice' || a === 'history' || a === 'chat' || a === 'ecmr')
      return this.overlays().open(l, a);
    let ok = false;
    if (a === 'step') ok = !!(await this.flows.step(l, NEXT[l.status]?.[0] ?? ''));
    else if (a === 'orderOk') ok = await this.flows.orderOk(l, false);
    else if (a === 'cancel') ok = await this.flows.cancel(l);
    else if (a === 'paid' || a === 'unpaid') ok = await this.flows.paid(l, a === 'paid');
    else if (a.startsWith('rate:')) ok = await this.flows.rate(l, Number(a.slice('rate:'.length)));
    else if (a.startsWith('crew:')) ok = await this.flows.crew(l, a.slice('crew:'.length) || null);
    if (ok) await this.store.load();
  }

  protected pod(l: Load, files: File[]): Promise<void> {
    return this.overlays().pod(l, files);
  }
  private savePos(p: LatLng): void {
    this.pos.set(p);
    this.prefs.savePos(p);
  }

  protected async toggleFree(): Promise<void> {
    const on = !!this.data()?.free;
    if (on) await this.flows.act(() => this.store.free(null, '', 0));
    else {
      const p = await this.geo.position().catch(() => null);
      if (!p) return void (await this.flows.say('loads.err.gps'));
      this.savePos(p);
      await this.flows.act(() => this.store.free(p, '', FREE_HOURS), 'loads.freeOn');
    }
    await this.store.load();
  }

  protected async panel(open: boolean): Promise<void> {
    if (open && !this.alerts()) this.alerts.set(await this.store.alerts().catch(() => []));
  }
  protected async alertAdd(): Promise<void> {
    const F = this.filters();
    const ok = await this.flows.act(
      () =>
        this.store.addAlert({
          q: F.q,
          kmin: F.kmin || '',
          body: F.body,
          wmax: F.wmax || '',
          r: this.radius(),
        }),
      'loads.alert.added',
    );
    if (ok) this.alerts.set(await this.store.alerts().catch(() => []));
  }
  protected alertUse(a: Alert): void {
    this.setFilters({
      ...this.filters(),
      q: a.q ?? '',
      kmin: Number(a.kmin) || 0,
      body: a.body || 'any',
      wmax: Number(a.wmax) || 0,
    });
  }
  protected async alertDel(a: Alert): Promise<void> {
    if (await this.flows.act(() => this.store.delAlert(a.id)))
      this.alerts.set(await this.store.alerts().catch(() => []));
  }
}

const FREE_HOURS = 24;
/* the dispatcher sees the driver's position at most this often */
const FOLLOW_MS = 295_000; // 5 minutes, a little less so a tick on time counts
