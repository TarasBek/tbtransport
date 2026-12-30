/* Who a client is: firm, UID, address, and (in my logists) e-mail and phone. Gives back the changed client. */
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { type Buyer } from '../../../lib/bill';
import { cleanVat } from '../../../lib/firm';
import { Field } from '../../../shared/field/field';
import { TPipe } from '../../../shared/pipes/t.pipe';

type TextKey = 'company' | 'addr' | 'zip' | 'city' | 'country' | 'vat' | 'email' | 'phone';
interface Row {
  k: TextKey;
  ph: string;
  label: string;
  wide?: boolean;
  type?: 'email' | 'tel';
}
const FIRM: readonly Row[] = [
  { k: 'company', ph: 'Gamma Sp. z o.o.', label: 'firm.f.company', wide: true },
  { k: 'vat', ph: 'PL1234567890', label: 'firm.f.vat' },
  { k: 'country', ph: 'PL', label: 'firm.f.country' },
  { k: 'addr', ph: 'Hauptstraße 1', label: 'firm.f.addr', wide: true },
  { k: 'zip', ph: '67-200', label: 'firm.f.zip' },
  { k: 'city', ph: 'Głogów', label: 'firm.f.city' },
];
const CONTACTS: readonly Row[] = [
  { k: 'email', ph: 'faktury@firma.pl', label: 'firm.f.email', wide: true, type: 'email' },
  { k: 'phone', ph: '+48 …', label: 'profile.phone', wide: true, type: 'tel' },
];

@Component({
  selector: 'tb-buyer-fields',
  template: `
    @for (f of rows(); track f.k) {
      <tb-field [label]="f.label | t" [class.wide]="f.wide">
        <input
          #box
          autocomplete="off"
          [type]="f.type ?? 'text'"
          [attr.data-f]="'bill-' + f.k"
          [placeholder]="f.ph"
          [value]="buyer()[f.k] ?? ''"
          (change)="set(f.k, box.value)"
        />
      </tb-field>
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: var(--sp-2);
    }
    .wide {
      grid-column: 1 / -1;
    }
  `,
  imports: [Field, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BuyerFields {
  readonly buyer = input.required<Buyer>();
  readonly contacts = input(false);
  readonly changed = output<Buyer>();
  protected readonly rows = computed(() => (this.contacts() ? [...FIRM, ...CONTACTS] : FIRM));

  protected set(k: TextKey, value: string): void {
    const b = { ...this.buyer(), [k]: value.trim() };
    if (k === 'country') b.country = b.country.toUpperCase();
    if (k === 'vat') {
      b.vat = cleanVat(value);
      const cc = b.vat.slice(0, 2);
      if (!b.country && /^[A-Z]{2}$/.test(cc)) b.country = cc;
    }
    this.changed.emit(b);
  }
}
