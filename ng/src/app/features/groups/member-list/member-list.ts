/* The members of a group: me first, then the nearest. Draws only; the page decides what a tap does. */
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ago, initial } from '../../../lib/convoy';
import { NumPipe } from '../../../shared/pipes/money.pipe';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { motionIcon, type Row } from '../group-rows';

@Component({
  selector: 'tb-member-list',
  imports: [TPipe, NumPipe],
  templateUrl: './member-list.html',
  styleUrl: './member-list.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MemberList {
  readonly rows = input.required<Row[]>();
  readonly owner = input('');
  /** I own the group: I may remove people */
  readonly boss = input(false);
  readonly hidden = input(false);
  readonly blind = input(false);
  readonly picked = output<string>();
  readonly chat = output<string>();
  readonly kick = output<string>();
  protected readonly initial = initial;
  protected readonly icon = motionIcon;
  protected readonly ago = ago;
}
