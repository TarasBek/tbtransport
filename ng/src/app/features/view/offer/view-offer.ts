/* «Offer a load»: the logist fills in the load and it opens in WhatsApp as a message to the driver. */
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { BLANK_OFFER, offerText, waLink, type Offer } from '../../../lib/status-view';
import { Field } from '../../../shared/field/field';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { TownField } from '../../../shared/town-field/town-field';

type Key = keyof Offer;
interface Box {
  key: Key;
  label: string;
  type: 'text' | 'date';
  ph: string;
}
// i18n-ok: placeholders are sample values (towns, numbers), the same in every language
const PAIRS: Box[][] = [
  [
    { key: 'date', label: 'pub.oDate', type: 'date', ph: '' },
    { key: 'time', label: 'pub.oTime', type: 'text', ph: '08:00–12:00' },
  ],
  [
    { key: 'weight', label: 'pub.oWeight', type: 'text', ph: '400' },
    { key: 'price', label: 'pub.oPrice', type: 'text', ph: '250' },
  ],
];
// i18n-ok: sample values
const SINGLE: Box[] = [
  { key: 'size', label: 'pub.oSize', type: 'text', ph: '2 EUR-Pal.' },
  { key: 'note', label: 'pub.oNote', type: 'text', ph: '' },
  { key: 'contact', label: 'pub.oContact', type: 'text', ph: 'Spedition XY, Max' },
];

@Component({
  selector: 'tb-view-offer',
  templateUrl: './view-offer.html',
  styleUrls: ['../view.css', './view-offer.css'],
  imports: [TPipe, Field, TownField],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ViewOffer {
  readonly phone = input.required<string>();
  /** the trip, when the driver takes an additional load on it ('' otherwise) */
  readonly extraRoute = input('');
  readonly cap = input('');

  protected readonly pairs = PAIRS;
  protected readonly single = SINGLE;
  protected readonly offer = signal<Offer>({ ...BLANK_OFFER });
  protected readonly need = signal(false);
  protected readonly ready = computed(() => !!(this.offer().from.trim() && this.offer().to.trim()));
  protected readonly link = computed(() =>
    this.ready() ? waLink(this.phone(), offerText(this.offer(), this.extraRoute())) : null,
  );
  protected readonly cleanCap = computed(() => this.cap().replace(/\.\s*$/, ''));

  protected set(key: Key, v: string): void {
    this.offer.update((o) => ({ ...o, [key]: v }));
    if (this.ready()) this.need.set(false);
  }

  protected send(ev: Event): void {
    if (this.ready()) return;
    ev.preventDefault();
    this.need.set(true);
  }
}
