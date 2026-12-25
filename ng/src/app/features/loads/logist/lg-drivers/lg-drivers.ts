/* 🚐 The dispatcher's own drivers and the drivers free right now. Draws only. */
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { type Driver } from '../../../../lib/loads.model';
import { Button } from '../../../../shared/button/button';
import { TbDatePipe } from '../../../../shared/pipes/date.pipe';
import { NumPipe } from '../../../../shared/pipes/money.pipe';
import { TPipe } from '../../../../shared/pipes/t.pipe';
import { TrustLine } from '../../load-bits/trust-line';

@Component({
  selector: 'tb-lg-drivers',
  imports: [Button, TbDatePipe, NumPipe, TPipe, TrustLine],
  templateUrl: './lg-drivers.html',
  styleUrls: ['../../load-bits/card.css', '../lg-home/lg-home.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LgDrivers {
  readonly partners = input.required<Driver[]>();
  readonly free = input.required<Driver[]>();
  readonly isPartner = input<(id: string) => boolean>(() => false);
  readonly offer = output<Driver>();
  readonly star = output<{ id: string; on: boolean }>();
}
