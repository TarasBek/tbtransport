/* The plan: trips, «free in a town» and «not available» days. Each row is edited in place; the page keeps the list. */
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { type Kind, type PlanItem } from '../../../lib/status';
import { Field } from '../../../shared/field/field';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { TownField } from '../../../shared/town-field/town-field';
import { AddlPick } from '../addl-pick/addl-pick';

@Component({
  selector: 'tb-plan-editor',
  templateUrl: './plan-editor.html',
  styleUrl: './plan-editor.css',
  imports: [Field, TPipe, TownField, AddlPick],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlanEditor {
  readonly plan = input.required<readonly PlanItem[]>();
  readonly changed = output<PlanItem[]>();

  protected set(i: number, patch: Partial<PlanItem>): void {
    this.changed.emit(this.plan().map((p, k) => (k === i ? { ...p, ...patch } : p)));
  }

  protected add(kind: Kind): void {
    this.changed.emit([...this.plan(), { kind, from: '', to: '', start: '', end: '', note: '' }]);
  }

  protected remove(i: number): void {
    this.changed.emit(this.plan().filter((_p, k) => k !== i));
  }
}
