/* The picked friend: standing or driving, how far, route to them, WhatsApp, how fresh the point is. */
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ago } from '../../../lib/convoy';
import { NumPipe } from '../../../shared/pipes/money.pipe';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { motionIcon, motionText, type Row } from '../group-rows';

@Component({
  selector: 'tb-member-card',
  imports: [TPipe, NumPipe],
  templateUrl: './member-card.html',
  styleUrl: './member-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MemberCard {
  readonly row = input.required<Row>();
  readonly closed = output<void>();
  readonly chat = output<string>();
  readonly report = output<void>();
  protected readonly icon = motionIcon;
  protected readonly text = computed(() => {
    const mo = this.row().motion;
    return mo ? motionText(mo) : null;
  });
  protected readonly ago = computed(() => {
    const l = this.row().l;
    return l ? ago(l.updated_at) : null;
  });
  protected readonly route = computed(() => {
    const r = this.row();
    return r.l && r.open && !r.mine
      ? 'https://www.google.com/maps/dir/?api=1&destination=' + r.l.lat + ',' + r.l.lng
      : '';
  });
}
