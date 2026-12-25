/* «Where / supplier»: type a name and pick a place from the suggestions, or «near me» for places around.
   A small container: it asks TomTom and the GPS itself, and reports the chosen name and position. */
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { I18n } from '../../../core/i18n';
import { Places, type Place } from '../../../core/places';
import { formatNum } from '../../../lib/money';
import { Links } from '../../../platform/links';
import { Geo } from '../../../platform/geo';
import { type LatLng } from '../../../lib/km';
import { Button } from '../../../shared/button/button';
import { Field } from '../../../shared/field/field';
import { Suggest } from '../../../shared/suggest/suggest';
import { MapPick, type MapPoint } from '../../../shared/map-pick/map-pick';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { nearCategories } from './near-categories';

export interface VendorPick {
  vendor: string;
  vendorG: LatLng | null;
}
const TYPE_PAUSE_MS = 350;
const MIN_CHARS = 3;

@Component({
  selector: 'tb-vendor-field',
  templateUrl: './vendor-field.html',
  styleUrl: './vendor-field.css',
  imports: [Field, Button, MapPick, Suggest, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VendorField {
  private readonly places = inject(Places);
  private readonly geo = inject(Geo);
  private readonly locale = inject(I18n).locale;
  protected readonly links = inject(Links);
  readonly value = input('');
  readonly category = input('');
  /** where the place is, when known (the map starts there) */
  readonly position = input<LatLng | null>(null);
  readonly picked = output<VendorPick>();

  protected readonly items = signal<Place[]>([]);
  protected readonly suggestions = computed(() =>
    this.items().map((p) => ({
      title: p.name,
      sub: p.address + (p.km === null ? '' : ' · ' + formatNum(p.km, 1, this.locale) + ' km'),
    })),
  );
  protected readonly status = signal('');
  protected readonly busy = signal(false);
  protected readonly mapOpen = signal(false);
  protected readonly mapStart = signal<LatLng | null>(null);
  private pos: LatLng | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private seq = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected typed(text: string): void {
    this.picked.emit({ vendor: text, vendorG: null });
    clearTimeout(this.timer);
    const s = ++this.seq;
    if (text.trim().length < MIN_CHARS) return this.items.set([]);
    /* wait for a pause in typing, so TomTom is not asked for every letter */
    this.timer = setTimeout(() => void this.suggest(text.trim(), s), TYPE_PAUSE_MS);
  }

  protected choose(p: Place): void {
    this.items.set([]);
    this.status.set('');
    this.picked.emit({ vendor: p.name, vendorG: p.pos });
  }

  protected openMap(): void {
    this.items.set([]);
    this.mapStart.set(this.position() ?? this.pos);
    this.mapOpen.set(true);
  }

  protected fromMap(p: MapPoint): void {
    this.mapOpen.set(false);
    this.status.set('expenses.place.fromMap');
    this.picked.emit({ vendor: p.name, vendorG: p.pos });
  }

  protected async nearMe(): Promise<void> {
    this.busy.set(true);
    this.status.set('expenses.place.searching');
    try {
      this.pos = await this.geo.position();
    } catch {
      this.busy.set(false);
      return this.status.set('expenses.place.noGps');
    }
    try {
      const found = await this.places.nearby(
        this.pos,
        nearCategories(this.category()),
        this.value() || this.category(),
      );
      this.items.set(found);
      this.status.set(found.length ? 'expenses.place.pick' : 'expenses.place.none');
    } catch {
      this.status.set('expenses.place.failed');
    }
    this.busy.set(false);
  }

  private async suggest(q: string, s: number): Promise<void> {
    try {
      const found = await this.places.search(q, this.pos);
      if (s === this.seq) this.items.set(found);
    } catch {
      if (s === this.seq) this.status.set('expenses.place.failed');
    }
  }
}
