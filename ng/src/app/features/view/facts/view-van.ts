/* The van (sizes, payload, doors) and its photos. */
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { type Vehicle } from '../../../lib/status';
import { vehicleRows } from '../../../lib/status-view';
import { Lightbox } from '../../../shared/lightbox/lightbox';
import { TPipe } from '../../../shared/pipes/t.pipe';

@Component({
  selector: 'tb-view-van',
  templateUrl: './view-van.html',
  styleUrls: ['../view.css', './facts.css'],
  imports: [TPipe, Lightbox],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ViewVan {
  readonly vehicle = input.required<Vehicle>();
  readonly photos = input<string[]>([]);
  protected readonly rows = computed(() => vehicleRows(this.vehicle()));
  protected readonly big = signal<string | null>(null);
}
