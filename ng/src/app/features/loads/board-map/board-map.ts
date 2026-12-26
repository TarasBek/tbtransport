/* 🗺 The board on a map: one price tag per loading place (several loads → «3 loads»); tapping one shows its cards. */
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { I18n } from '../../../core/i18n';
import { type LatLng } from '../../../lib/km';
import { byStart } from '../../../lib/loads';
import { type Load } from '../../../lib/loads.model';
import { formatEur0 } from '../../../lib/money';
import { PinMap, type Pin } from '../../../shared/pin-map/pin-map';

@Component({
  selector: 'tb-board-map',
  imports: [PinMap],
  template: `<tb-pin-map
    short
    [pins]="pins()"
    [me]="pos()"
    [selected]="selected()"
    [maxZoom]="9"
    [label]="label()"
    (picked)="picked.emit($event)"
  />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BoardMap {
  readonly items = input.required<{ l: Load }[]>();
  readonly pos = input<LatLng | null>(null);
  readonly selected = input<string | null>(null);
  readonly label = input('');
  readonly picked = output<string>();
  private readonly i18n = inject(I18n);
  protected readonly pins = computed<Pin[]>(() =>
    [...byStart(this.items())].map(([k, g]) => ({
      id: k,
      at: [g[0].l.from_lat, g[0].l.from_lng],
      kind: 'tag',
      cls: g.some((x) => x.l.direct) ? 'me' : '',
      text:
        g.length > 1
          ? this.i18n.t('loads.mapN', { n: g.length })
          : g[0].l.price
            ? formatEur0(g[0].l.price, this.i18n.locale)
            : this.i18n.t('loads.yourPrice'),
    })),
  );
}
