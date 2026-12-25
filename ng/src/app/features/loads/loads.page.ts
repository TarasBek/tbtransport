/* 📦 Loads, the driver's side: the board of open loads (filters, take, own price) and «Mine» (next step,
   documents, payment). The dispatcher's side and the documents still open the old page for now. */
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DocsStore } from '../../core/docs-store';
import { I18n } from '../../core/i18n';
import { LoadsStore, type Alert } from '../../core/loads-store';
import { KEYS, LocalSettings } from '../../core/storage';
import { boardItems, DATES, driverCosts, NO_FILTERS, SORTS, type Filters } from '../../lib/loads';
import { type Load } from '../../lib/loads.model';
import { distanceKm, type LatLng } from '../../lib/km';
import { netOfTrip } from '../../lib/trip';
import { todayIso } from '../../lib/dates';
import { Geo } from '../../platform/geo';
import { Links } from '../../platform/links';
import { Button } from '../../shared/button/button';
import { Chips, type Chip } from '../../shared/chips/chips';
import { TPipe } from '../../shared/pipes/t.pipe';
import { BoardCard, type BoardAction } from './board-card/board-card';
import { BoardFilters } from './board-filters/board-filters';
import { LoadFlows } from './load-flows';
import { MineCard, type MineAction } from './mine-card/mine-card';
import { NetInfo } from './net-info';
import { DocFlows, type Shown } from './doc-flows';
import { DocViewer } from './docs/doc-viewer';
import { HistorySheet } from './docs/history-sheet';
import { type HistoryEvent } from '../../lib/load-history';

const RELOAD_MS = 60_000;
const OLD_PAGE = '../loads.html';

@Component({
  selector: 'tb-loads-page',
  imports: [Button, Chips, TPipe, BoardCard, BoardFilters, MineCard, DocViewer, HistorySheet],
  providers: [LoadFlows, NetInfo, DocFlows],
  templateUrl: './loads.page.html',
  styleUrl: './loads.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoadsPage {
  private readonly store = inject(LoadsStore);
  private readonly docs = inject(DocsStore);
  private readonly settings = inject(LocalSettings);
  private readonly i18n = inject(I18n);
  private readonly geo = inject(Geo);
  private readonly links = inject(Links);
  protected readonly flows = inject(LoadFlows);
  private readonly netInfo = inject(NetInfo);
  private readonly docFlows = inject(DocFlows);
  /** a document over the screen */
  protected readonly shown = signal<Shown | null>(null);
  protected readonly history = signal<{ events: HistoryEvent[]; route: string } | null>(null);
  protected readonly data = this.store.data;
  protected readonly error = this.store.error;
  protected readonly view = signal<'board' | 'mine'>(
    this.settings.get(KEYS.loadsView) === 'mine' ? 'mine' : 'board',
  );
  protected readonly filters = signal<Filters>(this.savedFilters());
  protected readonly radius = signal(Number(this.settings.get(KEYS.loadsKm)) || 0);
  protected readonly pos = signal<LatLng | null>(this.lastPos());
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
    void this.store.load();
    const t = setInterval(() => void (document.hidden ? undefined : this.store.load()), RELOAD_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(t));
  }

  protected net(l: Load, d: number | null): number | null {
    const c = this.costs();
    return (
      netOfTrip(Number(l.price), l.km, d, { diesel: (c.cons / 100) * c.lp, toll: c.tollKm }, null)
        ?.net ?? null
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
  protected setFilters(f: Filters): void {
    this.filters.set(f);
    this.settings.set(KEYS.loadsFilters, JSON.stringify({ ...this.rawFilters(), ...f }));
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
    if (a === 'net') return this.netInfo.show(l, d, this.costs());
    if (a === 'reviews') return this.flows.reviews(l);
    if (a === 'chat') return this.links.open(OLD_PAGE);
    let ok: boolean | null = false;
    if (a === 'take') {
      ok = await this.flows.take(l);
      if (ok) this.setView('mine');
    } else if (a === 'bid') ok = await this.flows.bid(l);
    else if (a === 'cok') ok = (await this.flows.counter(l)) && (this.setView('mine'), true);
    else if (a === 'no') ok = await this.flows.decline(l);
    else if (a === 'unbid') ok = await this.flows.unbid(l);
    if (ok !== null) await this.store.load();
  }

  protected async onMine(l: Load, a: MineAction): Promise<void> {
    if (a === 'reviews') return this.flows.reviews(l);
    if (a === 'order') return this.show(this.docFlows.order(l));
    if (a === 'invoice') return this.show(this.docFlows.invoice(l)).then(() => this.store.load());
    if (a === 'history') return this.showHistory(l);
    if (a === 'chat' || a === 'ecmr') return this.links.open(OLD_PAGE);
    let ok = false;
    if (a === 'step') ok = !!(await this.flows.step(l, nextOf(l)));
    else if (a === 'orderOk') ok = await this.flows.orderOk(l, false);
    else if (a === 'cancel') ok = await this.flows.cancel(l);
    else if (a === 'paid' || a === 'unpaid') ok = await this.flows.paid(l, a === 'paid');
    else if (a.startsWith('rate:')) ok = await this.flows.rate(l, Number(a.slice('rate:'.length)));
    if (ok) await this.store.load();
  }

  protected async pod(l: Load, files: File[]): Promise<void> {
    if (await this.docFlows.pod(l, files)) await this.store.load();
  }
  private async show(p: Promise<Shown | null>): Promise<void> {
    const s = await p;
    if (s) this.shown.set(s);
  }
  private async showHistory(l: Load): Promise<void> {
    const events = await this.docFlows.history(l).catch(() => null);
    if (events) this.history.set({ events, route: l.from_label + ' → ' + l.to_label });
    else await this.flows.say('loads.err.net');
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
  protected openOld(): void {
    this.links.open(OLD_PAGE);
  }

  /** the old app's copy (tb_mk_f) may hold numbers as text and keys this screen does not use */
  private savedFilters(): Filters {
    const x = this.rawFilters();
    return {
      ...NO_FILTERS,
      q: String(x['q'] ?? ''),
      date: DATES.find((d) => d === x['date']) ?? 'all',
      kmin: Number(x['kmin']) || 0,
      body: String(x['body'] ?? 'any'),
      wmax: Number(x['wmax']) || 0,
      sort: SORTS.find((d) => d === x['sort']) ?? 'near',
      back: !!x['back'],
    };
  }
  private rawFilters(): Record<string, unknown> {
    try {
      return (
        (JSON.parse(this.settings.get(KEYS.loadsFilters) ?? '{}') as Record<string, unknown>) ?? {}
      );
    } catch {
      return {}; /* a broken copy: start clean */
    }
  }
  private lastPos(): LatLng | null {
    try {
      const p = JSON.parse(this.settings.get(KEYS.lastPos) ?? 'null') as {
        lat: number;
        lon: number;
        t: number;
      } | null;
      return p && Date.now() - p.t < DAY ? [p.lat, p.lon] : null;
    } catch {
      return null; /* no usable copy */
    }
  }
  private savePos(p: LatLng): void {
    this.pos.set(p);
    this.settings.set(KEYS.lastPos, JSON.stringify({ lat: p[0], lon: p[1], t: Date.now() }));
  }
}

const DAY = 864e5;
const FREE_HOURS = 24;
const nextOf = (l: Load): string =>
  ({ taken: 'onway', onway: 'loaded', loaded: 'delivered' })[l.status as string] ?? '';
