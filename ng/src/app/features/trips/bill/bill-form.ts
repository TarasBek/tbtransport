/* The form of an invoice: number, date, the client and the trips on it. Only collects; the parent saves. */
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { I18n } from '../../../core/i18n';
import {
  QUICK_PCT,
  billNet,
  billProblem,
  billVat,
  type BillDraft,
  type BillSeller,
  type Buyer,
} from '../../../lib/bill';
import { cleanVat } from '../../../lib/firm';
import { totals } from '../../../lib/invoice';
import { formatEur, parseNum } from '../../../lib/money';
import { Button } from '../../../shared/button/button';
import { Field } from '../../../shared/field/field';
import { TbDatePipe } from '../../../shared/pipes/date.pipe';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { routeText, type Trip } from '../trip.model';

const MAX_PCT = 50;
type TextKey = 'company' | 'addr' | 'zip' | 'city' | 'country' | 'vat';
const FIELDS: readonly { k: TextKey; ph: string }[] = [
  { k: 'company', ph: 'Gamma Sp. z o.o.' },
  { k: 'vat', ph: 'PL1234567890' },
  { k: 'addr', ph: 'Hauptstraße 1' },
  { k: 'zip', ph: '67-200' },
  { k: 'city', ph: 'Głogów' },
  { k: 'country', ph: 'PL' },
];

@Component({
  selector: 'tb-bill-form',
  templateUrl: './bill-form.html',
  styleUrl: './bill-form.css',
  imports: [Button, Field, TbDatePipe, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BillForm {
  private readonly i18n = inject(I18n);
  readonly start = input.required<BillDraft>();
  readonly trips = input.required<readonly Trip[]>();
  readonly buyers = input<readonly Buyer[]>([]);
  readonly seller = input<BillSeller | null>(null);
  readonly busy = input(false);
  readonly problem = input('');
  readonly save = output<BillDraft>();

  protected readonly fields = FIELDS;
  /* taken once: a list that reloads in the background must not wipe what is typed */
  protected readonly d = linkedSignal<BillDraft, BillDraft>({
    source: this.start,
    computation: (s, before) => before?.value ?? s,
  });
  protected readonly wrong = signal('');
  protected readonly rows = computed(() =>
    this.trips().map((x) => ({
      x,
      on: this.d().trips.includes(x.id),
      route: routeText(x),
      sum: this.eur(x.price),
    })),
  );
  protected readonly total = computed(() => {
    const s = this.seller(),
      { net } = billNet(
        this.rows()
          .filter((r) => r.on)
          .map((r) => r.x.price),
        this.d().buyer.off,
      );
    if (!s) return null;
    /* the VAT depends on the client's country: before that only the net sum is known */
    if (!this.d().buyer.country) return { sum: this.eur(net), vat: this.i18n.t('docs.net') };
    const rule = billVat(s, this.d().buyer);
    return {
      sum: this.eur(totals(net, rule.rate).total),
      vat: rule.rate
        ? this.i18n.t('docs.vat') + ' ' + rule.rate + ' %'
        : this.i18n.t('docs.vatKind.' + rule.kind),
    };
  });

  protected set(patch: Partial<BillDraft>): void {
    this.d.update((d) => ({ ...d, ...patch }));
  }
  protected setBuyer(k: TextKey, value: string): void {
    const b = { ...this.d().buyer, [k]: value };
    if (k === 'vat') {
      b.vat = cleanVat(value);
      const cc = b.vat.slice(0, 2);
      if (!b.country && /^[A-Z]{2}$/.test(cc)) b.country = cc;
    }
    if (k === 'country') b.country = value.trim().toUpperCase();
    this.set({ buyer: b });
  }
  protected setDays(value: string): void {
    this.set({ buyer: { ...this.d().buyer, days: Math.max(0, parseInt(value, 10) || 0) } });
  }
  /** a quick payment is counted from the documents; the switch below can still change that */
  protected setQuick(on: boolean): void {
    this.set({ buyer: { ...this.d().buyer, off: on ? QUICK_PCT : 0, fromDocs: on } });
  }
  protected setFromDocs(fromDocs: boolean): void {
    this.set({ buyer: { ...this.d().buyer, fromDocs } });
  }
  protected setOff(value: string): void {
    const pct = Math.min(MAX_PCT, Math.max(0, parseNum(value) ?? 0));
    this.set({ buyer: { ...this.d().buyer, off: pct } });
  }
  protected pick(company: string): void {
    const b = this.buyers().find((x) => x.company === company);
    if (b) this.set({ buyer: { ...b, client: this.d().buyer.client || b.client } });
  }
  protected toggle(id: string): void {
    const on = this.d().trips;
    this.set({ trips: on.includes(id) ? on.filter((x) => x !== id) : [...on, id] });
  }
  protected send(): void {
    const p = billProblem(this.d());
    this.wrong.set(p ?? '');
    if (!p) this.save.emit(this.d());
  }

  private eur(n: number): string {
    return formatEur(n, this.i18n.locale);
  }
}
