/* 🏢 The dispatcher's loads screen: overview, own loads with drivers' offers, drivers, invoices.
   Keeps the state; the pieces only draw; LgFlows asks the questions. */
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MeService } from '../../../core/me';
import { I18n } from '../../../core/i18n';
import { LogistStore } from '../../../core/logist-store';
import { isoDate, todayIso } from '../../../lib/dates';
import { hay } from '../../../lib/loads';
import {
  inFilter,
  invoicesXlsx,
  LG_FILTERS,
  periodStart,
  tasksOf,
  type LgFilter,
} from '../../../lib/logist';
import {
  type Driver,
  type DriverInvoice,
  type Load,
  type LogistStats,
} from '../../../lib/loads.model';
import { formatEur0 } from '../../../lib/money';
import { Files } from '../../../platform/files';
import { type Bar } from '../../../shared/bar-chart/bar-chart';
import { Button } from '../../../shared/button/button';
import { Chips, type Chip } from '../../../shared/chips/chips';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { type Tile } from '../../../shared/stat-tiles/stat-tiles';
import { LoadDraft } from '../load-draft';
import { LoadFlows } from '../load-flows';
import { LoadOverlays } from '../overlays/load-overlays';
import { LgCard, type LgEvent } from './lg-card/lg-card';
import { LgDrivers } from './lg-drivers/lg-drivers';
import { LgFlows } from './lg-flows';
import { LgMarks } from './lg-marks';
import { LgHome } from './lg-home/lg-home';
import { LgInvoices } from './lg-invoices/lg-invoices';

type Tab = 'home' | 'loads' | 'drivers' | 'inv';
const TABS: readonly Tab[] = ['home', 'loads', 'drivers', 'inv'];
const RELOAD_MS = 30_000;
const HM = 5;

@Component({
  selector: 'tb-logist-view',
  imports: [RouterLink, Button, Chips, TPipe, LgCard, LgDrivers, LgHome, LgInvoices, LoadOverlays],
  providers: [LoadFlows, LgFlows, LgMarks],
  templateUrl: './logist-view.html',
  styleUrl: './logist-view.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LogistView {
  private readonly store = inject(LogistStore);
  private readonly flows = inject(LgFlows);
  protected readonly marks = inject(LgMarks);
  private readonly loadFlows = inject(LoadFlows);
  private readonly i18n = inject(I18n);
  private readonly files = inject(Files);
  private readonly router = inject(Router);
  private readonly drafts = inject(LoadDraft);
  private readonly overlays = viewChild.required(LoadOverlays);
  private readonly me = inject(MeService).me;
  /** a dispatcher posts only after the firm is checked (tb_firm_apply → EU database) */
  protected readonly locked = computed(() => {
    const m = this.me();
    return !!m && 'vat_status' in m && m.vat_status !== 'ok';
  });
  protected readonly lockState = computed(() => this.me()?.vat_status ?? '');
  protected readonly data = this.store.data;
  protected readonly error = this.store.error;
  protected readonly tab = signal<Tab>('home');
  protected readonly q = signal('');
  protected readonly lf = signal<LgFilter>('act');
  protected readonly open = signal<ReadonlySet<string>>(new Set());
  protected readonly per = signal<'m' | 'q' | 'y'>('m');
  protected readonly stats = signal<LogistStats | null>(null);
  protected readonly statsError = signal('');
  protected readonly invoices = signal<DriverInvoice[] | null>(null);
  protected readonly invError = signal('');
  protected readonly today = todayIso();
  private readonly t = (k: string): string => this.i18n.t(k);

  protected readonly tabs = computed<Chip[]>(() =>
    TABS.map((v) => ({ value: v, label: this.t('lg.tab.' + v) })),
  );
  protected readonly periods = computed<Chip[]>(() =>
    (['m', 'q', 'y'] as const).map((v) => ({ value: v, label: this.t('ana.mode.' + v) })),
  );
  protected readonly invFilters = computed<Chip[]>(() =>
    (['open', 'late', 'paid', 'all'] as const).map((v) => ({
      value: v,
      label: this.t('lg.invf.' + v),
    })),
  );
  protected readonly mine = computed(() => this.data()?.mine ?? []);
  protected readonly filters = computed<Chip[]>(() =>
    LG_FILTERS.map((f) => {
      const n = this.mine().filter((l) => inFilter(f, l) && this.attention(l)).length;
      return { value: f, label: this.t('lg.f.' + f) + (n ? ' · ' + n : '') };
    }),
  );
  protected readonly list = computed(() => {
    const q = this.q().trim().toLowerCase(),
      L = this.mine().filter(
        (l) =>
          /* a changed load shows in every list: «delivered» would otherwise just disappear */
          (inFilter(this.lf(), l) || this.marks.changed().has(l.id)) &&
          (!q || q.split(/\s+/).every((w) => hay(l).includes(w))),
      );
    return [...L].sort((a, b) => Number(this.attention(b)) - Number(this.attention(a)));
  });
  protected readonly tasks = computed(() =>
    tasksOf(
      this.mine(),
      this.today,
      (id) => this.unread(id),
      (t) => new Date(t).toTimeString().slice(0, HM),
    ),
  );
  protected readonly road = computed(() =>
    this.mine().filter((l) => ['taken', 'onway', 'loaded'].includes(l.status)),
  );
  protected readonly tiles = computed<Tile[] | null>(() => {
    const S = this.stats(),
      eur = (n: number): string => formatEur0(n, this.i18n.locale);
    if (!S) return null;
    return [
      { label: this.t('lg.s.done'), value: String(S.done) },
      { label: this.t('lg.s.turnover'), value: eur(S.sum) },
      { label: '€/km', value: S.km ? (S.sum / S.km).toFixed(2) : '–' },
      { label: this.t('lg.s.posted'), value: String(S.posted) },
      { label: this.t('lg.s.cancelled'), value: String(S.cancelled) },
      { label: this.t('lg.s.toPay'), value: eur(S.open_sum) },
    ];
  });
  protected readonly months = computed<Bar[]>(() =>
    (this.stats()?.months ?? []).map((x) => ({
      label: x.m.slice(2),
      value: Number(x.sum) || 0,
      text: formatEur0(Number(x.sum) || 0, this.i18n.locale),
    })),
  );
  protected readonly best = computed<Bar[]>(() =>
    (this.stats()?.drivers ?? []).map((d) => ({
      label: d.name,
      value: d.sum,
      text: d.n + ' · ' + formatEur0(d.sum, this.i18n.locale),
    })),
  );
  protected readonly unreadOf =
    (l: Load) =>
    (driver?: string): number =>
      (this.data()?.unread ?? [])
        .filter((u) => u.load === l.id && (!driver || u.driver === driver))
        .reduce((a, u) => a + u.n, 0);
  protected readonly isPartner = (id: string): boolean =>
    (this.data()?.partners ?? []).some((d) => d.id === id);

  constructor() {
    void this.reload();
    const t = setInterval(() => void (document.hidden ? undefined : this.store.load()), RELOAD_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(t));
  }

  private unread(id: string): number {
    return (this.data()?.unread ?? []).filter((u) => u.load === id).reduce((a, u) => a + u.n, 0);
  }
  private attention(l: Load): boolean {
    return (
      this.marks.changed().has(l.id) ||
      this.unread(l.id) > 0 ||
      (l.status === 'open' && (l.bids?.length ?? 0) > 0)
    );
  }

  protected async reload(): Promise<void> {
    await this.store.load();
    if (this.tab() === 'home') await this.loadStats();
    if (this.tab() === 'inv') await this.loadInvoices();
  }
  protected setTab(v: string): void {
    const t = TABS.find((x) => x === v) ?? 'home';
    this.tab.set(t);
    if (t === 'home' && !this.stats()) void this.loadStats();
    if (t === 'inv' && !this.invoices()) void this.loadInvoices();
  }
  protected setFilter(v: string): void {
    this.lf.set(LG_FILTERS.find((x) => x === v) ?? 'act');
  }
  protected setPer(v: string): void {
    this.per.set(v === 'q' || v === 'y' ? v : 'm');
    void this.loadStats();
  }
  protected showChanged(): void {
    this.q.set('');
    this.setTab('loads');
  }
  protected flip(id: string): void {
    if (this.open().has(id)) this.marks.seen(id);
    this.open.update((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  private async loadStats(): Promise<void> {
    try {
      this.stats.set(await this.store.stats(isoDate(periodStart(this.per())), this.today));
      this.statsError.set('');
    } catch {
      this.statsError.set('loads.err.other');
    }
  }
  private async loadInvoices(): Promise<void> {
    try {
      this.invoices.set(await this.store.invoices());
      this.invError.set('');
    } catch {
      this.invError.set('loads.err.other');
    }
  }

  protected async newLoad(target?: Driver): Promise<void> {
    if (this.locked()) return void (await this.router.navigateByUrl('/cabinet/firm'));
    if (!(await this.loadFlows.ready(true))) return;
    this.drafts.draft.set(target ? { target: { id: target.id, name: target.name ?? '' } } : {});
    void this.router.navigateByUrl('/loads/new');
  }

  protected async onCard(l: Load, e: LgEvent): Promise<void> {
    const b = e.bid,
      ov = this.overlays();
    if (e.a === 'chat')
      return ov.open(
        l,
        'chat',
        e.driver,
        (b?.name ?? l.other?.name ?? '') +
          ' · ' +
          l.from_label.split(',')[0] +
          ' → ' +
          l.to_label.split(',')[0],
      );
    if (e.a === 'order' || e.a === 'ecmr' || e.a === 'invoice' || e.a === 'history')
      return ov.open(l, e.a);
    if (e.a === 'share') return this.flows.share(l);
    if (e.a === 'again') {
      this.drafts.draft.set({ from: l });
      return void (await this.router.navigateByUrl('/loads/new'));
    }
    if (e.a === 'reviews') return this.reviews(l);
    let ok = false;
    if (e.a === 'accept' && b) ok = await this.flows.accept(l, b);
    else if (e.a === 'refuse' && b) ok = await this.flows.refuse(l, b);
    else if (e.a === 'counter' && b) ok = await this.flows.counter(l, b);
    else if ((e.a === 'star' || e.a === 'unstar') && e.driver)
      ok = await this.flows.partner(e.driver, e.a === 'star');
    else if (e.a === 'paySent') ok = await this.flows.paySent(l.id, !l.pay_sent_at);
    else if (e.a === 'cancel') ok = await this.flows.cancel(l);
    if (!ok) return;
    await this.store.load();
    this.marks.seen(l.id); /* the dispatcher's own change is no news */
  }
  private reviews(l: Load): Promise<void> {
    return this.loadFlows.reviews(l);
  }

  protected async star(x: { id: string; on: boolean }): Promise<void> {
    if (await this.flows.partner(x.id, x.on)) await this.store.load();
  }
  protected viewInvoice(x: DriverInvoice): void {
    if (x.inv.doc)
      this.overlays().showDoc({ kind: 'invoice', doc: x.inv.doc }, 'Rechnung ' + x.inv.no);
  }
  protected async paySent(x: DriverInvoice): Promise<void> {
    if (await this.flows.paySent(x.id, !x.pay_sent_at))
      await Promise.all([this.loadInvoices(), this.store.load()]);
  }
  protected async xlsx(): Promise<void> {
    await this.files.save(
      'Rechnungen ' + this.today + '.xlsx',
      invoicesXlsx(this.invoices() ?? []),
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
  }
}
