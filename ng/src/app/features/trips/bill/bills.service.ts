/* 🧾 Invoices made from journal trips: stored whole (list «rechnungen»), the clients and the last number in the profile. */
import { Injectable, computed, inject } from '@angular/core';
import { DocsStore } from '../../../core/docs-store';
import { Firm } from '../../../core/firm';
import { MeService } from '../../../core/me';
import { Tracking } from '../../../core/tracking';
import {
  counterBefore,
  counterOf,
  findBuyer,
  makeBill,
  payTag,
  suggestNo,
  withBuyer,
  type Bill,
  type BillCounter,
  type BillDraft,
  type BillSeller,
  type Buyer,
  type PayTag,
} from '../../../lib/bill';
import { todayIso } from '../../../lib/dates';
import { firmReady, partyOf } from '../../../lib/firm';
import { TripsService } from '../trips.service';

const NS = 'rechnungen';
const PROFILE = '_profile';
const COUNTER = 'invoice';
const BUYERS = 'buyers';

@Injectable({ providedIn: 'root' })
export class BillsService {
  private readonly store = inject(DocsStore);
  private readonly firm = inject(Firm);
  private readonly me = inject(MeService);
  private readonly trips = inject(TripsService);
  private readonly tracking = inject(Tracking);
  private readonly bills = this.store.list(NS);
  private readonly profile = this.store.list(PROFILE);

  /** both lists are here: before that a number could be given twice */
  readonly ready = computed(() => !!this.bills.rows() && !!this.profile.rows());
  readonly error = computed(() => this.bills.error() ?? this.profile.error());
  readonly buyers = computed<Buyer[]>(
    () => (this.row(BUYERS) as { list?: Buyer[] } | undefined)?.list ?? [],
  );
  readonly nextNo = computed(() =>
    suggestNo((this.row(COUNTER) as BillCounter | undefined) ?? null, todayIso()),
  );

  /** invoice number → when its money is due */
  readonly pays = computed<Record<string, PayTag>>(() =>
    Object.fromEntries(
      (this.bills.rows() ?? []).map((r) => {
        const b = r.data as Bill;
        return [b.no, payTag(b, todayIso(), this.tracking.parcels()[r.id])];
      }),
    ),
  );

  find(no: string): { id: string; bill: Bill } | null {
    const r = no && this.bills.rows()?.find((x) => (x.data as Bill).no === no);
    return r ? { id: r.id, bill: r.data as Bill } : null;
  }

  /** my firm for the invoice, or null when its address or IBAN is missing */
  async seller(): Promise<BillSeller | null> {
    const me = this.me.me() ?? (await this.me.load()),
      bank = this.firm.bank();
    return me && firmReady(me) && bank.iban ? { party: partyOf(me), bank } : null;
  }

  /** id – the invoice that is being changed; null – a new one */
  async save(id: string | null, d: BillDraft, seller: BillSeller): Promise<Bill> {
    const got = this.bill(id)?.got;
    const bill: Bill = {
      ...(got ? { got } : {}),
      ...d,
      no: d.no.trim(),
      doc: makeBill(d, this.trips.trips() ?? [], seller),
    };
    const old = this.bill(id)?.no ?? '',
      dropped = (this.trips.trips() ?? []).filter(
        (x) => old && x.inv === old && !d.trips.includes(x.id),
      );
    await this.store.put(NS, id ?? 'r' + Date.now(), bill);
    const counter = counterOf(bill.no);
    if (!id && counter) await this.store.put(PROFILE, COUNTER, counter);
    await this.saveBuyer(d.buyer);
    for (const x of dropped) await this.trips.update(x.id, { inv: '' });
    for (const t of d.trips) await this.trips.update(t, { inv: bill.no });
    return bill;
  }

  /** the trips are free again; the number too, when it was the last one given */
  async remove(id: string): Promise<void> {
    const no = this.bill(id)?.no;
    if (!no) return;
    await this.store.remove(NS, id);
    for (const x of (this.trips.trips() ?? []).filter((t) => t.inv === no))
      await this.trips.update(x.id, { inv: '' });
    const last = counterBefore(no, this.row(COUNTER) as BillCounter | undefined);
    if (last) await this.store.put(PROFILE, COUNTER, last);
    if (this.tracking.parcels()[id]) await this.tracking.stop(id);
  }

  /** the client has the documents since this day; '' – not yet after all */
  async setGot(no: string, got: string): Promise<void> {
    const b = this.find(no);
    if (b) await this.store.put(NS, b.id, { ...b.bill, got });
  }

  saveBuyer(b: Buyer): Promise<void> {
    return this.store.put(PROFILE, BUYERS, { list: withBuyer(this.buyers(), b) });
  }

  async dropBuyer(name: string): Promise<void> {
    const b = findBuyer(this.buyers(), name);
    if (b) await this.store.put(PROFILE, BUYERS, { list: this.buyers().filter((x) => x !== b) });
  }

  private bill(id: string | null): Bill | undefined {
    return this.bills.rows()?.find((r) => r.id === id)?.data as Bill | undefined;
  }
  private row(id: string): unknown {
    return this.profile.rows()?.find((r) => r.id === id)?.data;
  }
}
