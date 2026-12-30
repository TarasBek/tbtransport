/* 📒 Trip journal: the form, the period filter, the sums and the trips. Data from TripsService; the parts only draw. */
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { DocFiles } from '../../core/doc-files';
import { periodFilter } from '../../core/cadences';
import { errorCode } from '../../core/errors';
import { I18n } from '../../core/i18n';
import { Toasts } from '../../core/toasts';
import { clientNames, findBuyer, type Buyer } from '../../lib/bill';
import { dmy } from '../../lib/dates';
import { formatEur0, formatNum } from '../../lib/money';
import { logSum } from '../../lib/trips';
import { Button } from '../../shared/button/button';
import { Card } from '../../shared/card/card';
import { Dialogs } from '../../shared/dialog/dialogs';
import { Empty } from '../../shared/empty/empty';
import { FilesSheet } from '../../shared/files-sheet/files-sheet';
import { PageHeader } from '../../shared/page-header/page-header';
import { PeriodSelect } from '../../shared/period-select/period-select';
import { TPipe } from '../../shared/pipes/t.pipe';
import { StatTiles, type Tile } from '../../shared/stat-tiles/stat-tiles';
import {
  blankTrip,
  cmrOf,
  routeText,
  tripDraftOf,
  tripProblem,
  tripRecord,
  type Trip,
  type TripDraft,
} from './trip.model';
import { LogistsSheet } from './logists/logists-sheet';
import { BillsService } from './bill/bills.service';
import { DocsGot } from './bill/docs-got';
import { TripBill } from './bill/trip-bill';
import { TripForm } from './trip-form/trip-form';
import { TripList } from './trip-list/trip-list';
import { TripsService } from './trips.service';

type Message = { key: string; params?: Record<string, string> } | null;

@Component({
  selector: 'tb-trips-page',
  templateUrl: './trips.page.html',
  styleUrl: './trips.page.css',
  imports: [
    PageHeader,
    Card,
    Empty,
    Button,
    StatTiles,
    FilesSheet,
    TripForm,
    TripList,
    TripBill,
    DocsGot,
    LogistsSheet,
    TPipe,
    PeriodSelect,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TripsPage {
  private readonly service = inject(TripsService);
  private readonly bills = inject(BillsService);
  private readonly dialogs = inject(Dialogs);
  private readonly toasts = inject(Toasts);
  private readonly files = inject(DocFiles);
  private readonly i18n = inject(I18n);

  protected readonly all = this.service.trips;
  protected readonly error = this.service.error;
  protected readonly buyers = this.bills.buyers;
  protected readonly logists = computed(() => clientNames(this.service.logists(), this.buyers()));
  /** opens on the cadence that is going on; without one – everything */
  protected readonly period = periodFilter(this.all);
  protected readonly shown = this.period.shown;
  protected readonly total = computed(() => logSum(this.all() ?? []));
  protected readonly sum = computed(() => logSum(this.shown()));
  protected readonly tiles = computed<Tile[]>(() => {
    const s = this.sum(),
      loc = this.i18n.locale,
      t = this.i18n.t.bind(this.i18n);
    return [
      { value: String(s.n), label: t('trips.sum.trips') },
      { value: String(Math.round(s.km)), label: 'km' },
      { value: formatEur0(s.eur, loc), label: t('trips.sum.income') },
      { value: s.km ? formatNum(s.eur / s.km, 2, loc) : '–', label: '€/km' },
    ];
  });
  protected readonly eur0 = (v: number): string => formatEur0(v, this.i18n.locale);

  protected readonly editing = signal<Trip | null>(null);
  protected readonly start = signal<TripDraft>(blankTrip());
  protected readonly busy = signal(false);
  protected readonly message = signal<Message>(null);
  /** after saving with a new client: «add to my logists?» */
  protected readonly offer = signal('');
  /** the panel with my logists: opened by its button, or from the trip form to put a new one into the trip */
  protected readonly logistsFor = signal<'list' | 'trip' | null>(null);
  private readonly form = viewChild.required(TripForm);
  /** the trip whose invoice is open */
  protected readonly billOf = signal<Trip | null>(null);
  protected readonly pays = this.bills.pays;
  /** the invoice whose documents have reached the client */
  protected readonly docsOf = signal<string | null>(null);
  private readonly cmrId = signal<string | null>(null);
  protected readonly cmrSheet = computed(() => {
    const x = (this.all() ?? []).find((t) => t.id === this.cmrId());
    return x ? cmrOf(x) : null;
  });

  protected startEdit(x: Trip): void {
    this.editing.set(x);
    this.start.set(tripDraftOf(x));
    this.message.set(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected stopEdit(): void {
    this.editing.set(null);
    this.start.set(blankTrip());
  }

  protected async save(e: { draft: TripDraft; kmGuess: number }): Promise<void> {
    const wrong = tripProblem(e.draft);
    if (wrong) return this.message.set({ key: wrong });
    this.busy.set(true);
    try {
      const editing = this.editing(),
        record = tripRecord(e.draft, e.kmGuess);
      if (editing) await this.service.update(editing.id, record);
      else await this.service.add(record);
      this.message.set({ key: editing ? 'expenses.msg.saved' : 'trips.msg.added' });
      const client = e.draft.client.trim();
      this.offer.set(client && !this.service.hasLogist(client) ? client : '');
      this.editing.set(null);
      this.start.set(blankTrip());
    } catch (err) {
      this.message.set({ key: 'expenses.msg.failed', params: { code: errorCode(err) } });
    } finally {
      this.busy.set(false);
    }
  }

  protected async addOffered(): Promise<void> {
    const n = this.offer();
    this.offer.set('');
    await this.addLogist(n);
  }

  protected async addLogist(name: string): Promise<void> {
    if (this.logistsFor() === 'trip') {
      this.form().setClient(name);
      this.logistsFor.set(null);
    }
    if (this.service.hasLogist(name)) return;
    try {
      await this.service.saveLogists([...this.service.logists(), name]);
      this.message.set({ key: 'trips.logists.added', params: { name } });
    } catch (err) {
      this.message.set({ key: 'expenses.msg.failed', params: { code: errorCode(err) } });
    }
  }

  /** with the firm's details in it the row is not thrown away by one wrong tap */
  protected async dropLogist(n: string): Promise<void> {
    const t = this.i18n.t.bind(this.i18n);
    if (
      findBuyer(this.buyers(), n) &&
      !(await this.dialogs.confirm({
        icon: '🗑',
        title: n,
        text: t('logist.del'),
        ok: t('common.delete'),
        cancel: t('common.cancel'),
        danger: true,
      }))
    )
      return;
    await this.bills.dropBuyer(n);
    await this.service.saveLogists(this.service.logists().filter((x) => x !== n));
  }

  protected async saveBuyer(b: Buyer): Promise<void> {
    try {
      await this.bills.saveBuyer(b);
      this.toasts.show('firm.saved');
    } catch {
      this.toasts.show('bill.gotFail');
    }
  }

  protected togglePaid(x: Trip): Promise<void> {
    return this.service.update(x.id, { paid: !x.paid });
  }

  protected openCmr(x: Trip): void {
    this.cmrId.set(x.id);
  }
  protected closeCmr(): void {
    this.cmrId.set(null);
  }

  protected async remove(x: Trip): Promise<void> {
    const t = this.i18n.t.bind(this.i18n);
    const ok = await this.dialogs.confirm({
      icon: '🗑',
      title: t('trips.del.title'),
      danger: true,
      ok: t('common.delete'),
      cancel: t('common.cancel'),
      text: routeText(x) + '\n' + dmy(x.date) + ' · ' + this.eur0(x.price),
      note: t(x.cmr.length ? 'trips.del.noteCmr' : 'trips.del.note') + t('trips.del.final'),
    });
    if (!ok) return;
    await this.service.remove(x);
    await this.files
      .trashAll(x.cmr)
      .catch(() => undefined); /* the trip is gone; a file left on the Drive harms nothing */
  }
}
