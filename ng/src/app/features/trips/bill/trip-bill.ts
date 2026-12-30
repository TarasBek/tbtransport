/* 🧾 The invoice of a trip: a new one is filled in, a finished one is shown (PDF, change). */
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { errorCode } from '../../../core/errors';
import { I18n } from '../../../core/i18n';
import { Toasts } from '../../../core/toasts';
import { blankBuyer, findBuyer, type BillDraft, type BillSeller } from '../../../lib/bill';
import { todayIso } from '../../../lib/dates';
import { type AnyDoc } from '../../../lib/docs.model';
import { Dialogs } from '../../../shared/dialog/dialogs';
import { DocViewer } from '../../../shared/docs/doc-viewer';
import { Empty } from '../../../shared/empty/empty';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { Sheet } from '../../../shared/sheet/sheet';
import { type Trip } from '../trip.model';
import { TripsService } from '../trips.service';
import { BillForm } from './bill-form';
import { BillsService } from './bills.service';

@Component({
  selector: 'tb-trip-bill',
  templateUrl: './trip-bill.html',
  imports: [BillForm, DocViewer, Empty, Sheet, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TripBill {
  readonly trip = input.required<Trip>();
  readonly closed = output<void>();
  private readonly service = inject(BillsService);
  private readonly trips = inject(TripsService);
  private readonly dialogs = inject(Dialogs);
  private readonly toasts = inject(Toasts);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18n);

  protected readonly ready = this.service.ready;
  protected readonly error = this.service.error;
  protected readonly buyers = this.service.buyers;
  protected readonly seller = signal<BillSeller | null>(null);
  protected readonly editing = signal(false);
  protected readonly busy = signal(false);
  protected readonly problem = signal('');
  /** the number after saving: the trip that came in still has the old one */
  private readonly savedNo = signal<string | null>(null);
  protected readonly made = computed(() => this.service.find(this.savedNo() ?? this.trip().inv));
  protected readonly shown = computed<AnyDoc | null>(() => {
    const b = this.made();
    return b && !this.editing() ? { kind: 'bill', doc: b.bill.doc } : null;
  });
  /** an invoice made for a load from the exchange lives there, not here */
  protected readonly elsewhere = computed(
    () => this.ready() && !!this.trip().inv && !this.made() && !this.editing(),
  );
  protected readonly start = computed<BillDraft>(() => {
    const x = this.trip(),
      b = this.made()?.bill;
    if (b) return { no: b.no, date: b.date, buyer: b.buyer, trips: b.trips };
    const known = findBuyer(this.buyers(), x.client);
    return {
      no: this.service.nextNo(),
      date: todayIso(),
      buyer: known ? { ...known, client: x.client || known.client } : blankBuyer(x.client),
      trips: [x.id],
    };
  });
  /** unpaid trips without an invoice, and those already on this one */
  protected readonly free = computed(() => {
    const own = this.made()?.bill.no;
    return (this.trips.trips() ?? []).filter(
      (x) => x.id === this.trip().id || (x.inv ? x.inv === own : !x.paid),
    );
  });

  constructor() {
    /* the firm's data is asked for only when a form is about to open */
    effect(() => {
      if (this.ready() && !this.shown() && !this.elsewhere() && !this.seller())
        void this.loadSeller();
    });
  }

  protected async save(d: BillDraft): Promise<void> {
    const seller = this.seller(),
      own = this.made()?.id ?? null,
      taken = this.service.find(d.no.trim());
    if (!seller) return;
    if (taken && taken.id !== own) return this.problem.set('bill.err.taken');
    this.busy.set(true);
    this.problem.set('');
    try {
      const b = await this.service.save(own, d, seller);
      this.savedNo.set(b.no);
      this.editing.set(false);
    } catch (e) {
      this.problem.set(errorCode(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(): Promise<void> {
    const b = this.made(),
      t = this.i18n.t.bind(this.i18n);
    if (!b) return;
    const ok = await this.dialogs.confirm({
      icon: '🗑',
      title: b.bill.no,
      text: t('bill.delText'),
      note: t('bill.delNote'),
      ok: t('common.delete'),
      cancel: t('common.cancel'),
      danger: true,
    });
    if (!ok) return;
    try {
      await this.service.remove(b.id);
      this.closed.emit();
    } catch {
      this.toasts.show('bill.gotFail');
    }
  }

  private async loadSeller(): Promise<void> {
    const s = await this.service.seller().catch(() => null);
    if (s) return this.seller.set(s);
    const t = this.i18n.t.bind(this.i18n);
    this.closed.emit();
    const go = await this.dialogs.confirm({
      icon: '🏢',
      title: t('firm.title'),
      text: t('docs.needFirmInvoice'),
      ok: t('docs.fillFirm'),
      cancel: t('common.cancel'),
    });
    if (go) await this.router.navigateByUrl('/cabinet/firm');
  }
}
