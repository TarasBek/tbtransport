/* The journal: one row per trip with «paid» switch, CMR, edit and delete. Only draws; the page acts. */
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { I18n } from '../../../core/i18n';
import { type PayTag } from '../../../lib/bill';
import { formatEur0, formatNum } from '../../../lib/money';
import { Button } from '../../../shared/button/button';
import { ListRow } from '../../../shared/list-row/list-row';
import { TbDatePipe } from '../../../shared/pipes/date.pipe';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { routeText, type Trip } from '../trip.model';

@Component({
  selector: 'tb-trip-list',
  templateUrl: './trip-list.html',
  styleUrl: './trip-list.css',
  imports: [ListRow, Button, TPipe, TbDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TripList {
  private readonly i18n = inject(I18n);
  readonly trips = input.required<readonly Trip[]>();
  /** invoice number → when its money is due */
  readonly pays = input<Record<string, PayTag>>({});
  readonly edit = output<Trip>();
  readonly remove = output<Trip>();
  readonly paid = output<Trip>();
  readonly cmr = output<Trip>();
  readonly bill = output<Trip>();
  /** the client got the documents of this invoice (its number) */
  readonly docs = output<string>();

  protected readonly rows = computed(() =>
    this.trips().map((x) => {
      const loc = this.i18n.locale,
        perKm = x.km ? formatNum(x.price / x.km, 2, loc) : '–';
      const sub = [Math.round(x.km) + ' km', perKm + ' €/km', x.client, x.note]
        .filter(Boolean)
        .join(' · ');
      const pay = x.inv && !x.paid ? this.pays()[x.inv] : undefined;
      return { x, pay, heading: routeText(x), sub, amount: formatEur0(x.price, loc) };
    }),
  );
}
