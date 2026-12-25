/* A street field: TomTom streets and addresses inside the chosen town as you type. A full address also fills the town. */
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { I18n } from '../../../core/i18n';
import { Places, type Address } from '../../../core/places';
import { type LatLng } from '../../../lib/km';
import { Field } from '../../../shared/field/field';
import { Suggest, type Suggestion } from '../../../shared/suggest/suggest';
import { TPipe } from '../../../shared/pipes/t.pipe';

export interface StreetPick {
  a: string;
  g: LatLng | null;
  c?: string;
}
const PAUSE_MS = 350;
const MIN_CHARS = 3;
let nextId = 0;

@Component({
  selector: 'tb-street-field',
  templateUrl: './street-field.html',
  imports: [Field, Suggest, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StreetField {
  private readonly places = inject(Places);
  private readonly i18n = inject(I18n);
  readonly label = input.required<string>();
  readonly value = input('');
  /** «Linz, AT»: streets are searched there */
  readonly town = input('');
  readonly field = input('');
  readonly changed = output<StreetPick>();

  protected readonly listId = 'tb-street-' + nextId++;
  protected readonly items = signal<Address[]>([]);
  protected readonly suggestions = computed<Suggestion[]>(() =>
    this.items().map((a) => ({
      title: a.street,
      sub:
        [a.postal, a.town].filter(Boolean).join(' ') +
        ', ' +
        a.cc +
        (a.number ? '' : ' · ' + this.i18n.t('trips.street.number')),
    })),
  );
  private timer: ReturnType<typeof setTimeout> | undefined;
  private seq = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected typed(text: string): void {
    this.changed.emit({ a: text, g: null });
    clearTimeout(this.timer);
    const s = ++this.seq;
    if (text.trim().length < MIN_CHARS) return this.items.set([]);
    /* wait for a pause in typing, so TomTom is not asked for every letter */
    this.timer = setTimeout(() => void this.search(text.trim(), s), PAUSE_MS);
  }

  /** a street without a number stays open for typing the number; with a number its position counts */
  protected pick(i: number): void {
    const a = this.items()[i];
    this.items.set([]);
    const town = this.town().trim() ? undefined : a.town + ', ' + a.cc;
    if (!a.number) return this.changed.emit({ a: a.street + ' ', g: null, c: town });
    this.changed.emit({
      a: [a.street, [a.postal, a.town].filter(Boolean).join(' ')].join(', '),
      g: a.pos,
      c: town,
    });
  }

  protected blur(): void {
    this.items.set([]);
  }

  private async search(q: string, s: number): Promise<void> {
    const found = await this.places.streets(q, this.town()).catch(() => []);
    if (s === this.seq) this.items.set(found.filter((a) => a.street));
  }
}
