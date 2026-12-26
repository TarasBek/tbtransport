/* 🏢 The dispatcher's overview: what needs attention, trips on the road, statistics for the period. Draws only. */
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { etaOf, type Task } from '../../../../lib/logist';
import { type Load } from '../../../../lib/loads.model';
import { BarChart, type Bar } from '../../../../shared/bar-chart/bar-chart';
import { Button } from '../../../../shared/button/button';
import { Chips, type Chip } from '../../../../shared/chips/chips';
import { Eur0Pipe } from '../../../../shared/pipes/money.pipe';
import { TPipe } from '../../../../shared/pipes/t.pipe';
import { StatTiles, type Tile } from '../../../../shared/stat-tiles/stat-tiles';
import { StatusTag } from '../../load-bits/status-tag';
import { PinMap, type Pin } from '../../../../shared/pin-map/pin-map';

@Component({
  selector: 'tb-lg-home',
  imports: [Button, Chips, Eur0Pipe, TPipe, BarChart, StatTiles, StatusTag, PinMap],
  templateUrl: './lg-home.html',
  styleUrls: ['../../load-bits/card.css', './lg-home.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LgHome {
  readonly tasks = input.required<Task[]>();
  readonly road = input.required<Load[]>();
  /** drivers on the road with a known position */
  protected readonly roadPins = computed<Pin[]>(() =>
    this.road().flatMap((l) =>
      l.pos_at && l.pos_lat != null && l.pos_lng != null
        ? [
            {
              id: l.id,
              at: [l.pos_lat, l.pos_lng],
              kind: 'person',
              cls: 'me',
              text: (l.other?.name ?? '').split(' ')[0],
              initial: (l.other?.name ?? '?')[0].toUpperCase(),
            },
          ]
        : [],
    ),
  );
  /** null while the statistics load; a translation key or code when they failed */
  readonly tiles = input<Tile[] | null>(null);
  readonly statsError = input('');
  readonly months = input<Bar[]>([]);
  readonly best = input<Bar[]>([]);
  readonly periods = input.required<Chip[]>();
  readonly per = input('m');
  readonly empty = input(false);
  readonly go = output<'loads' | 'inv'>();
  readonly perChange = output<string>();
  readonly share = output<Load>();
  readonly newLoad = output<void>();
  protected readonly eta = etaOf;
  protected where(l: Load): string {
    return 'https://www.google.com/maps/search/?api=1&query=' + l.pos_lat + ',' + l.pos_lng;
  }
}
