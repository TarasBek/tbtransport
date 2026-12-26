/* The driver's firm and how to reach him: WhatsApp, a call, the live location, the languages he speaks. */
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { type StatusState } from '../../../lib/status';
import { digits, firmRows, waLink } from '../../../lib/status-view';
import { JoinPipe } from '../../../shared/pipes/join.pipe';
import { TPipe } from '../../../shared/pipes/t.pipe';

@Component({
  selector: 'tb-view-contact',
  templateUrl: './view-contact.html',
  styleUrls: ['../view.css', './facts.css'],
  imports: [TPipe, JoinPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ViewContact {
  readonly state = input.required<StatusState>();
  protected readonly firm = computed(() => firmRows(this.state().firm));
  protected readonly phone = computed(() => digits(this.state().phone));
  protected readonly wa = computed(() => waLink(this.state().phone));
}
