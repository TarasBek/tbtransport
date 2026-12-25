/* 🚚 The «My fleet» row on the driver's «Mine» tab and its sheet: what is open, and the questions. */
import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { type CrewMember, type Fleet } from '../../../core/loads-store';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { FleetFlows } from './fleet-flows';
import { FleetSheet, type FleetAct } from './fleet-sheet';

@Component({
  selector: 'tb-fleet-box',
  imports: [TPipe, FleetSheet],
  providers: [FleetFlows],
  template: `
    <button type="button" class="row" (click)="open.set(true)">
      <span
        >🚚
        {{
          fleet()?.owner ? fleet()?.owner?.company || fleet()?.owner?.name : ('fleet.title' | t)
        }}</span
      >
      <small>{{ (fleet()?.owner ? 'fleet.firmDriver' : 'fleet.short') | t }} ›</small>
    </button>
    @if (open()) {
      <tb-fleet-sheet
        [fleet]="fleet() ?? {}"
        (closed)="open.set(false)"
        (act)="act($event)"
        (vehicle)="vehicle($event)"
        (remove)="remove($event)"
      />
    }
  `,
  styles: `
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      margin: 0 0 var(--sp-3);
      padding: var(--sp-3) var(--sp-4);
      border: 1px solid var(--line);
      border-radius: var(--r-l);
      background: var(--card);
      color: var(--ink);
      font: inherit;
      font-weight: var(--fw-heavy);
      cursor: pointer;
    }
    small {
      color: var(--mute);
      font-size: var(--fs-xs);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FleetBox {
  readonly fleet = input<Fleet | null | undefined>(null);
  readonly changed = output<void>();
  private readonly flows = inject(FleetFlows);
  protected readonly open = signal(false);

  protected async act(a: FleetAct): Promise<void> {
    if (await this.flows.act(a, this.fleet() ?? {})) this.changed.emit();
  }
  protected async vehicle(x: CrewMember): Promise<void> {
    if (await this.flows.vehicle(x)) this.changed.emit();
  }
  protected async remove(x: CrewMember): Promise<void> {
    if (await this.flows.remove(x)) this.changed.emit();
  }
}
