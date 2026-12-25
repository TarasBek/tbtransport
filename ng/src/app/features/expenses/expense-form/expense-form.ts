/* The form for a new or an edited expense. It keeps its own copy of what is typed and hands the result out
   through `save`; the page decides what happens with it. */
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { vrDef } from '../../../lib/expenses';
import { formatEur, formatNum, parseNum } from '../../../lib/money';
import { I18n, type Params } from '../../../core/i18n';
import { Button } from '../../../shared/button/button';
import { Card } from '../../../shared/card/card';
import { Chips, type Chip } from '../../../shared/chips/chips';
import { Field } from '../../../shared/field/field';
import { FilePick } from '../../../shared/file-pick/file-pick';
import { TPipe } from '../../../shared/pipes/t.pipe';
import {
  CATEGORIES,
  FUEL,
  PAYMENTS,
  VAT_RATES,
  VIGNETTE_CAT,
  catVat,
  type Draft,
} from '../expense.model';
import { VignetteBox } from '../vignette-box/vignette-box';
import { VendorField, type VendorPick } from '../vendor-field/vendor-field';
import { vatLine } from './vat-line';

/** diesel price per litre is shown to a tenth of a cent, as on the pump */
const PRICE_DECIMALS = 3;

@Component({
  selector: 'tb-expense-form',
  templateUrl: './expense-form.html',
  styleUrl: './expense-form.css',
  imports: [Card, Field, Chips, Button, FilePick, TPipe, VignetteBox, VendorField],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpenseForm {
  private readonly i18n = inject(I18n);
  /** what the form starts with; a new value (another expense to edit, or a fresh form) replaces what was typed */
  readonly start = input.required<Draft>();
  readonly editing = input(false);
  readonly busy = input(false);
  /** a translation key with its values, shown under the buttons */
  readonly message = input<{ key: string; params?: Record<string, string> } | null>(null);
  readonly save = output<Draft>();
  readonly cancelled = output<void>();
  /** the user switched «VAT back» on a new expense: remembered for the next one */
  readonly vatBackChosen = output<boolean>();
  /** receipts can be read on this phone: show «scan a receipt» on a new expense */
  readonly canScan = input(false);
  /** the phone's document scanner is there (otherwise the receipt comes from the camera / gallery) */
  readonly hasScanner = input(false);
  readonly scanning = input(false);
  readonly scan = output<Draft>();
  readonly scanPhoto = output<{ draft: Draft; file: File }>();

  protected readonly d = linkedSignal(() => this.start());
  protected readonly payments = PAYMENTS;
  protected readonly vatRates = VAT_RATES;
  protected readonly categories = computed<Chip[]>(() =>
    CATEGORIES.map(([value, icon]) => ({ value, icon, label: this.i18n.t('cat.' + value) })),
  );
  protected readonly isFuel = computed(() => this.d().cat === FUEL);
  protected readonly isToll = computed(() => this.d().cat === VIGNETTE_CAT);
  protected readonly hasVat = computed(() => (parseNum(this.d().vat) ?? 0) > 0);
  /** the VAT line as a translation key with the sums already written in the user's way */
  protected readonly vat = computed((): { key: string; params: Params } | null => {
    const v = vatLine(this.d()),
      eur = (n: number): string => formatEur(n, this.i18n.locale);
    if (v.kind === 'noVat') return { key: 'expenses.calc.noVat', params: { sum: eur(v.sum) } };
    if (v.kind === 'back')
      return { key: 'expenses.calc.back', params: { net: eur(v.net), vat: eur(v.vat) } };
    if (v.kind === 'noBack')
      return { key: 'expenses.calc.noBack', params: { vat: eur(v.vat), sum: eur(v.sum) } };
    return null;
  });
  protected readonly perLiter = computed(() => {
    const a = parseNum(this.d().amount),
      l = parseNum(this.d().liters);
    return a && l ? formatNum(a / l, PRICE_DECIMALS, this.i18n.locale) + ' €/l' : '–';
  });

  protected set(patch: Partial<Draft>): void {
    this.d.update((d) => ({ ...d, ...patch }));
  }

  protected category(cat: string): void {
    this.d.update((d) => {
      const vat = this.editing() ? d.vat : String(catVat(cat));
      return {
        ...d,
        cat,
        vat,
        vr: d.vrManual ? d.vr : vrDef(cat, vat),
        liters: cat === FUEL ? d.liters : '',
      };
    });
  }

  protected vatRate(vat: string): void {
    this.d.update((d) => ({ ...d, vat, vr: d.vrManual ? d.vr : vrDef(d.cat, vat) }));
  }

  protected vatBack(on: boolean): void {
    this.set({ vr: on, vrManual: true });
    if (!this.editing()) this.vatBackChosen.emit(on);
  }

  protected vendor(p: VendorPick): void {
    this.set(p);
  }
}
