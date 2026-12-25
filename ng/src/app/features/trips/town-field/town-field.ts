/* A town field: suggestions from the town list as you type, towns of a postal code («1100», «A-1100») from TomTom. */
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
import { Cities } from '../../../core/cities';
import { I18n } from '../../../core/i18n';
import { Places, type Address } from '../../../core/places';
import { postalQuery, searchCities, type City } from '../../../lib/cities';
import { type LatLng } from '../../../lib/km';
import { Field } from '../../../shared/field/field';
import { Suggest, type Suggestion } from '../../../shared/suggest/suggest';

export interface TownPick {
  c: string;
  g: LatLng | null;
}
type Item = { kind: 'city'; city: City } | { kind: 'postal'; a: Address };
const PAUSE_MS = 350;
let nextId = 0;

@Component({
  selector: 'tb-town-field',
  templateUrl: './town-field.html',
  imports: [Field, Suggest],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TownField {
  private readonly cities = inject(Cities);
  private readonly places = inject(Places);
  private readonly i18n = inject(I18n);
  readonly label = input.required<string>();
  readonly value = input('');
  readonly placeholder = input('');
  /** for tests and the form: data-f of the input */
  readonly field = input('');
  readonly changed = output<TownPick>();

  protected readonly listId = 'tb-town-' + nextId++;
  protected readonly items = signal<Item[]>([]);
  protected readonly note = signal('');
  protected readonly suggestions = computed<Suggestion[]>(() =>
    this.items().map((x) =>
      x.kind === 'city'
        ? { title: x.city.n + ', ' + x.city.c, sub: x.city.a }
        : { title: x.a.town + ', ' + x.a.cc, sub: x.a.postal },
    ),
  );
  private timer: ReturnType<typeof setTimeout> | undefined;
  private seq = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected focus(): void {
    void this.cities.load();
  }

  protected typed(text: string): void {
    this.changed.emit({ c: text, g: null });
    clearTimeout(this.timer);
    const s = ++this.seq,
      postal = postalQuery(text);
    this.note.set('');
    if (!postal)
      return this.items.set(
        searchCities(this.cities.list(), text).map((city) => ({ kind: 'city', city })),
      );
    this.items.set([]);
    this.note.set(this.i18n.t('trips.town.postal', { code: postal.q }));
    /* wait for a pause in typing, so TomTom is not asked for every digit */
    this.timer = setTimeout(() => void this.byPostal(postal.q, postal.cc, s), PAUSE_MS);
  }

  protected pick(i: number): void {
    const x = this.items()[i];
    this.items.set([]);
    if (x.kind === 'city') this.changed.emit({ c: x.city.n + ', ' + x.city.c, g: null });
    else this.changed.emit({ c: x.a.town + ', ' + x.a.cc, g: x.a.pos });
  }

  protected blur(): void {
    this.items.set([]);
    this.note.set('');
  }

  private async byPostal(code: string, cc: string, s: number): Promise<void> {
    const found = await this.places.postal(code, cc).catch(() => null);
    if (s !== this.seq) return;
    this.items.set((found ?? []).map((a) => ({ kind: 'postal', a })));
    this.note.set(
      found === null
        ? this.i18n.t('expenses.place.failed')
        : found.length
          ? ''
          : this.i18n.t('trips.town.none'),
    );
  }
}
