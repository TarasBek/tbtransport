/* 🗺 Choosing a point on a map: move the map under the pin → the address of that point and the places right there.
   Used for an expense's place and, later, for addresses of trips and the planner. */
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import * as L from 'leaflet';
import { APP_CONFIG } from '../../core/config';
import { Places, type Place } from '../../core/places';
import { roundPos } from '../../lib/address';
import { VIENNA, type LatLng } from '../../lib/km';
import { BackButton } from '../../platform/back-button';
import { Geo } from '../../platform/geo';
import { Button } from '../button/button';
import { TPipe } from '../pipes/t.pipe';

export interface MapPoint {
  name: string;
  pos: LatLng;
}
const COORD_DIGITS = 5;
const MAX_PLACES = 6;
const ZOOM_NEAR = 16;
const ZOOM_CITY = 12;
const SETTLE_MS = 450;

@Component({
  selector: 'tb-map-pick',
  templateUrl: './map-pick.html',
  styleUrl: './map-pick.css',
  imports: [Button, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MapPick {
  private readonly places = inject(Places);
  private readonly geo = inject(Geo);
  private readonly tomtomKey = inject(APP_CONFIG).tomtomKey;
  readonly start = input<LatLng | null>(null);
  readonly picked = output<MapPoint>();
  readonly closed = output<void>();

  protected readonly address = signal('');
  protected readonly looking = signal(true);
  protected readonly near = signal<Place[]>([]);
  protected readonly chosen = signal<Place | null>(null);
  protected readonly status = signal('');
  private readonly box = viewChild.required<ElementRef<HTMLElement>>('map');
  private map: L.Map | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private seq = 0;

  constructor() {
    const destroy = inject(DestroyRef);
    destroy.onDestroy(inject(BackButton).onBack(() => (this.closed.emit(), true)));
    destroy.onDestroy(() => {
      clearTimeout(this.timer);
      this.map?.remove();
    });
    afterNextRender(() => this.draw());
  }

  protected toggle(p: Place): void {
    this.chosen.update((c) => (c === p ? null : p));
  }

  protected confirm(): void {
    const m = this.map;
    if (!m) return;
    const p = this.chosen(),
      c = m.getCenter();
    this.picked.emit(
      p
        ? { name: [p.name, p.address].filter(Boolean).join(', '), pos: roundPos(p.pos) }
        : { name: this.address(), pos: roundPos([c.lat, c.lng]) },
    );
  }

  protected async find(query: string): Promise<void> {
    if (query.trim().length < 2) return;
    const pos = await this.places.geocode(query.trim()).catch(() => null);
    if (pos) this.map?.setView(pos, ZOOM_NEAR);
    else this.status.set('map.notFound');
  }

  protected async here(): Promise<void> {
    try {
      this.map?.setView(await this.geo.position(), ZOOM_NEAR);
    } catch {
      this.status.set('map.noGps');
    }
  }

  private draw(): void {
    const s = this.start();
    this.map = L.map(this.box().nativeElement, { zoomControl: false }).setView(
      s ?? VIENNA,
      s ? ZOOM_NEAR : ZOOM_CITY,
    );
    const tiles = this.tomtomKey
      ? L.tileLayer(
          'https://api.tomtom.com/map/1/tile/basic/main/{z}/{x}/{y}.png?key=' +
            encodeURIComponent(this.tomtomKey),
          { maxZoom: 22, attribution: '© TomTom' },
        )
      : L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '© OpenStreetMap',
        });
    tiles.addTo(this.map);
    this.map.on('movestart', () => this.reset());
    this.map.on('moveend', () => this.settle());
    this.settle();
  }

  private reset(): void {
    this.seq++;
    this.looking.set(true);
    this.chosen.set(null);
    this.near.set([]);
    this.status.set('');
  }

  /** asks for the address only once the map stops moving, not for every frame of a swipe */
  private settle(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.lookup(), SETTLE_MS);
  }

  private async lookup(): Promise<void> {
    const m = this.map;
    if (!m) return;
    const c = m.getCenter(),
      pos: LatLng = [c.lat, c.lng],
      s = ++this.seq;
    const [addr, near] = await Promise.all([
      this.places.reverse(pos).catch(() => ''),
      this.places.around(pos).catch(() => []),
    ]);
    if (s !== this.seq) return;
    this.address.set(addr || c.lat.toFixed(COORD_DIGITS) + ', ' + c.lng.toFixed(COORD_DIGITS));
    this.near.set(near.slice(0, MAX_PLACES));
    this.looking.set(false);
  }
}
