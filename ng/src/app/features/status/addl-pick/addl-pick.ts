/* «Extra load during the trip»: open / no, and how much room is free. Must be answered before saving. */
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TPipe } from '../../../shared/pipes/t.pipe';

@Component({
  selector: 'tb-addl-pick',
  templateUrl: './addl-pick.html',
  styleUrl: './addl-pick.css',
  imports: [TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddlPick {
  readonly value = input('');
  readonly cap = input('');
  readonly changed = output<{ addl?: string; cap?: string }>();
}
