/* 🗺 A Leaflet map with pins: people (a round initial + first name) or price tags. Tapping a pin emits its id;
   cards for the picked pin are drawn by the page, not inside the map. Used by groups and loads. */
import {
  ChangeDetectionStrategy,
  booleanAttribute,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import * as L from 'leaflet';
import { APP_CONFIG } from '../../core/config';
import { VIENNA, type LatLng } from '../../lib/km';
import { tiles } from '../map-pick/tiles';

const ZOOM_EUROPE = 5;
const ZOOM_ME = 8;
const ZOOM_ONE = 9;
const FIT_PAD = 50;
const ZOOM_FOCUS = 12;
const ME_RADIUS = 7;
const esc = (t: string): string => t.replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

export interface Pin {
  id: string;
  at: LatLng;
  /** a person: initial in a circle + name; a tag: a price bubble */
  kind: 'person' | 'tag';
  text: string;
  /** person colour: open (green), me (blue), old (grey); tag: me (own direct load) */
  cls?: string;
  initial?: string;
}

@Component({
  selector: 'tb-pin-map',
  template:
    '<div #box class="map" [class.short]="short()" role="application" [attr.aria-label]="label()"></div>',
  styleUrl: './pin-map.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PinMap {
  readonly pins = input.required<Pin[]>();
  /** my own position, drawn as a blue dot */
  readonly me = input<LatLng | null>(null);
  readonly selected = input<string | null>(null);
  readonly label = input('');
  /** fit no closer than this */
  readonly maxZoom = input(ZOOM_ONE + 2);
  readonly short = input(false, { transform: booleanAttribute });
  readonly picked = output<string>();
  private readonly box = viewChild.required<ElementRef<HTMLDivElement>>('box');
  private readonly key = inject(APP_CONFIG).tomtomKey;
  private map: L.Map | null = null;
  private layer: L.LayerGroup | null = null;
  private fitted = -1;

  constructor() {
    afterNextRender(() => {
      const me = this.me();
      this.map = L.map(this.box().nativeElement, { zoomControl: false }).setView(
        me ?? VIENNA,
        me ? ZOOM_ME : ZOOM_EUROPE,
      );
      tiles(this.key).addTo(this.map);
      this.layer = L.layerGroup().addTo(this.map);
      this.paint();
    });
    effect(() => {
      this.pins();
      this.me();
      this.selected();
      this.paint();
    });
    effect(() => this.focus(this.selected()));
    inject(DestroyRef).onDestroy(() => this.map?.remove());
  }

  private paint(): void {
    if (!this.map || !this.layer) return;
    this.layer.clearLayers();
    const pts: LatLng[] = [];
    for (const p of this.pins()) {
      L.marker(p.at, { icon: this.icon(p) })
        .on('click', () => this.picked.emit(p.id))
        .addTo(this.layer);
      pts.push(p.at);
    }
    const me = this.me();
    if (me) {
      L.circleMarker(me, { radius: ME_RADIUS, className: 'pm-me' }).addTo(this.layer);
      pts.push(me);
    }
    if (this.fitted !== pts.length) {
      if (pts.length > 1)
        this.map.fitBounds(pts, { padding: [FIT_PAD, FIT_PAD], maxZoom: this.maxZoom() });
      else if (pts.length === 1) this.map.setView(pts[0], ZOOM_ONE);
    }
    this.fitted = pts.length;
  }

  /* Leaflet takes a pin as markup; the texts are escaped */
  private icon(p: Pin): L.DivIcon {
    const on = this.selected() === p.id ? ' on' : '';
    const html =
      p.kind === 'tag'
        ? `<div class="pm-tag ${p.cls ?? ''}${on}">${esc(p.text)}</div>`
        : `<div class="cv-pin ${p.cls ?? ''}${on}"><i>${esc(p.initial ?? '?')}</i><span>${esc(p.text)}</span></div>`;
    return L.divIcon({ className: '', iconSize: [0, 0], html });
  }

  private focus(id: string | null): void {
    const p = id ? this.pins().find((x) => x.id === id) : undefined;
    if (p && this.map && p.kind === 'person')
      this.map.setView(p.at, ZOOM_FOCUS, { animate: false });
  }
}
