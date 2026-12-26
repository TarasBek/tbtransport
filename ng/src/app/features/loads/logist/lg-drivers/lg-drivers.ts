/* 🚐 The dispatcher's own drivers and the drivers free right now. Draws only. */
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { type Driver } from '../../../../lib/loads.model';
import { Button } from '../../../../shared/button/button';
import { TbDatePipe } from '../../../../shared/pipes/date.pipe';
import { NumPipe } from '../../../../shared/pipes/money.pipe';
import { TPipe } from '../../../../shared/pipes/t.pipe';
import { TrustLine } from '../../load-bits/trust-line';
import { PinMap, type Pin } from '../../../../shared/pin-map/pin-map';

@Component({
  selector: 'tb-lg-drivers',
  imports: [Button, TbDatePipe, NumPipe, TPipe, TrustLine, PinMap],
  templateUrl: './lg-drivers.html',
  styleUrls: ['../../load-bits/card.css', '../lg-home/lg-home.css', './lg-drivers.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LgDrivers {
  readonly partners = input.required<Driver[]>();
  readonly free = input.required<Driver[]>();
  readonly isPartner = input<(id: string) => boolean>(() => false);
  /** free drivers and own drivers with a known place (approximate, as the drivers share it) */
  protected readonly pins = computed<Pin[]>(() => {
    const pin = (d: Driver, star: boolean): Pin[] =>
      d.lat != null && d.lng != null
        ? [
            {
              id: d.id,
              at: [d.lat, d.lng],
              kind: 'person',
              cls: 'open',
              text: (d.name ?? '').split(' ')[0] + (star ? ' · ⭐' : ''),
              initial: (d.name ?? '?')[0].toUpperCase(),
            },
          ]
        : [];
    const free = this.free();
    return [
      ...free.flatMap((d) => pin(d, false)),
      ...this.partners()
        .filter((d) => !free.some((x) => x.id === d.id))
        .flatMap((d) => pin(d, true)),
    ];
  });
  readonly offer = output<Driver>();
  readonly star = output<{ id: string; on: boolean }>();
}
