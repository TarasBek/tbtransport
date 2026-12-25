/* 🗺 Friends on the map: one pin per member with a fresh point. Tapping a pin picks the member;
   the card for the picked member is drawn by the page, not inside the map. */
import {
  ChangeDetectionStrategy,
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
import { APP_CONFIG } from '../../../core/config';
import { initial } from '../../../lib/convoy';
import { VIENNA, type LatLng } from '../../../lib/km';
import { tiles } from '../../../shared/map-pick/tiles';
import { type Row } from '../group-rows';

const ZOOM_EUROPE = 5;
const ZOOM_ME = 8;
const ZOOM_ONE = 9;
const ZOOM_MAX_FIT = 11;
const ZOOM_FOCUS = 12;
const FIT_PAD = 50;
const esc = (t: string): string => t.replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

@Component({
  selector: 'tb-group-map',
  template: '<div #box class="map" role="application" [attr.aria-label]="label()"></div>',
  styleUrl: './group-map.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GroupMap {
  readonly rows = input.required<Row[]>();
  readonly me = input<LatLng | null>(null);
  readonly selected = input<string | null>(null);
  readonly label = input('');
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
      this.paint(this.rows());
    });
    effect(() => this.paint(this.rows()));
    effect(() => this.focus(this.selected()));
    inject(DestroyRef).onDestroy(() => this.map?.remove());
  }

  private paint(rows: Row[]): void {
    if (!this.map || !this.layer) return;
    this.layer.clearLayers();
    const pts: LatLng[] = [];
    for (const r of rows) {
      if (!r.l) continue;
      const at: LatLng = [r.l.lat, r.l.lng];
      L.marker(at, { icon: this.pin(r) })
        .on('click', () => this.picked.emit(r.m.user_id))
        .addTo(this.layer);
      pts.push(at);
    }
    if (this.fitted !== pts.length) {
      if (pts.length > 1)
        this.map.fitBounds(pts, { padding: [FIT_PAD, FIT_PAD], maxZoom: ZOOM_MAX_FIT });
      else if (pts.length === 1) this.map.setView(pts[0], ZOOM_ONE);
    }
    this.fitted = pts.length;
  }

  /* Leaflet takes a pin as markup; the name is escaped */
  private pin(r: Row): L.DivIcon {
    const cls = r.open ? 'open' : r.mine ? 'me' : r.old ? 'old' : '';
    const first = (r.m.name ?? '').split(' ')[0];
    return L.divIcon({
      className: '',
      iconSize: [0, 0],
      html: `<div class="cv-pin ${cls}"><i>${esc(initial(r.m.name))}</i><span>${esc(first)}</span></div>`,
    });
  }

  private focus(id: string | null): void {
    const l = id ? this.rows().find((r) => r.m.user_id === id)?.l : undefined;
    if (l && this.map) this.map.setView([l.lat, l.lng], ZOOM_FOCUS, { animate: false });
  }
}
