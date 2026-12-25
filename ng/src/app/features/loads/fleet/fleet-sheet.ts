/* 🚚 My fleet: my own drivers with their vehicles and the code to add one – or the firm I drive for. Draws only. */
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { type CrewMember, type Fleet } from '../../../core/loads-store';
import { Button } from '../../../shared/button/button';
import { Sheet } from '../../../shared/sheet/sheet';
import { TPipe } from '../../../shared/pipes/t.pipe';

export type FleetAct = 'leave' | 'code' | 'share' | 'join';

@Component({
  selector: 'tb-fleet-sheet',
  imports: [Button, Sheet, TPipe],
  templateUrl: './fleet-sheet.html',
  styleUrl: './fleet-sheet.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FleetSheet {
  readonly fleet = input.required<Fleet>();
  readonly closed = output<void>();
  readonly act = output<FleetAct>();
  readonly vehicle = output<CrewMember>();
  readonly remove = output<CrewMember>();
}
