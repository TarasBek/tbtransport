/* The form for a new or an edited trip. Keeps its own copy of what is typed; kilometres are counted by TomTom
   as the route changes; the page decides what happens on save. */
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { I18n } from '../../../core/i18n';
import { gmapPlace, gmapRoute } from '../../../lib/trips';
import { Button } from '../../../shared/button/button';
import { Card } from '../../../shared/card/card';
import { Field } from '../../../shared/field/field';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { MAX_VIA, type Point, type TripDraft } from '../trip.model';
import { TripKm } from '../trip-km';
import { StreetField, type StreetPick } from '../../../shared/street-field/street-field';
import { TownField, type TownPick } from '../../../shared/town-field/town-field';

type End = 'from' | 'to';
const PAUSE_MS = 800;
const MIN_PER_H = 60;
/** the last line of the logists dropdown: not a name, but «add a new one» */
const NEW_LOGIST = '+';

@Component({
  selector: 'tb-trip-form',
  templateUrl: './trip-form.html',
  styleUrl: './trip-form.css',
  imports: [Card, Field, Button, TPipe, TownField, StreetField],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TripForm {
  private readonly km = inject(TripKm);
  private readonly i18n = inject(I18n);
  readonly start = input.required<TripDraft>();
  readonly editing = input(false);
  readonly busy = input(false);
  readonly logists = input<readonly string[]>([]);
  readonly message = input<{ key: string; params?: Record<string, string> } | null>(null);
  readonly save = output<{ draft: TripDraft; kmGuess: number }>();
  readonly cancelled = output<void>();
  readonly addLogist = output<void>();

  protected readonly d = linkedSignal(() => this.start());
  protected readonly kmGuess = signal(0);
  protected readonly kmStatus = signal<{
    key: string;
    params?: Record<string, string | number>;
    bad?: boolean;
  } | null>(null);
  protected readonly maxVia = MAX_VIA;
  protected readonly newLogist = NEW_LOGIST;
  protected readonly links = computed(() => {
    const d = this.d(),
      x = { from: d.from.c, fromA: d.from.a, to: d.to.c, toA: d.to.a, via: d.via };
    return {
      from: d.from.c || d.from.a ? gmapPlace(d.from.c, d.from.a) : '',
      to: d.to.c || d.to.a ? gmapPlace(d.to.c, d.to.a) : '',
      route: d.from.c && d.to.c ? gmapRoute(x) : '',
    };
  });
  private timer: ReturnType<typeof setTimeout> | undefined;
  private seq = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected set(patch: Partial<TripDraft>): void {
    this.d.update((d) => ({ ...d, ...patch }));
  }

  /** a logist chosen in the dropdown or just added by the page */
  setClient(client: string): void {
    this.set({ client });
  }

  protected logistPicked(value: string): void {
    if (value === NEW_LOGIST) this.addLogist.emit();
    else this.setClient(value);
  }

  protected town(end: End, p: TownPick): void {
    this.d.update((d) => ({ ...d, [end]: { ...d[end], c: p.c, g: p.g } }));
    this.routeChanged();
  }

  protected street(end: End, p: StreetPick): void {
    this.d.update((d) => ({ ...d, [end]: { c: p.c ?? d[end].c, a: p.a, g: p.g } }));
    this.routeChanged();
  }

  protected viaTown(i: number, p: TownPick): void {
    this.setVia(i, (v) => ({ ...v, c: p.c, g: p.g }));
  }

  protected viaStreet(i: number, p: StreetPick): void {
    this.setVia(i, (v) => ({ c: p.c ?? v.c, a: p.a, g: p.g }));
  }

  protected addVia(): void {
    if (this.d().via.length < MAX_VIA)
      this.set({ via: [...this.d().via, { c: '', a: '', g: null }] });
  }

  protected removeVia(i: number): void {
    this.set({ via: this.d().via.filter((_v, k) => k !== i) });
    this.routeChanged();
  }

  protected kmTyped(v: string): void {
    this.seq++;
    clearTimeout(this.timer);
    this.kmStatus.set(null);
    this.set({ km: v });
  }

  /** the route changed: a quick guess now, TomTom after a pause in typing */
  protected routeChanged(): void {
    clearTimeout(this.timer);
    const s = ++this.seq,
      d = this.d();
    this.kmGuess.set(this.km.guess(d));
    this.set({ km: '' });
    if (!this.km.ready(d)) return this.kmStatus.set(null);
    this.kmStatus.set({ key: 'trips.km.counting' });
    this.timer = setTimeout(
      () => void this.countKm(s),
      PAUSE_MS,
    ); /* not on every letter: TomTom is asked once typing stops */
  }

  private setVia(i: number, fn: (v: Point) => Point): void {
    this.set({ via: this.d().via.map((v, k) => (k === i ? fn(v) : v)) });
    this.routeChanged();
  }

  private async countKm(s: number): Promise<void> {
    const r = await this.km.byRoad(this.d());
    if (s !== this.seq) return;
    if (!r.ok) return this.kmStatus.set({ key: r.key, params: r.params, bad: true });
    const { km, min, legs } = r.route;
    this.set({ km: String(km) });
    const time = min
      ? this.i18n.t('trips.km.time', { h: Math.floor(min / MIN_PER_H), m: min % MIN_PER_H })
      : '';
    this.kmStatus.set({
      key: 'trips.km.done',
      params: { legs: legs.length > 1 ? legs.join(' + ') + ' = ' : '', km, time },
    });
  }
}
