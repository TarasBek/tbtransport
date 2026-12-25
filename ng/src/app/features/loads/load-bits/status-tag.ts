/* The coloured status chip of a load. */
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { type LoadStatus } from '../../../lib/loads.model';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { statusTag } from '../load-labels';

@Component({
  selector: 'tb-status-tag',
  imports: [TPipe],
  template: '<span class="tag" [class]="tag()[1]">{{ tag()[0] | t }}</span>',
  styleUrl: './tag.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusTag {
  readonly status = input.required<LoadStatus>();
  readonly logist = input(false);
  protected readonly tag = computed(() => statusTag(this.status(), this.logist()));
}
