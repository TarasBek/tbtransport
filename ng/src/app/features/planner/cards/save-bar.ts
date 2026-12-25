/* ⭐ Save the route on screen: name it, update the saved copy, or save as a new one. */
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { PlannerSaved } from '../planner-saved';
import { PlannerState } from '../planner-state';

@Component({
  selector: 'tb-pl-savebar',
  imports: [TPipe],
  templateUrl: './save-bar.html',
  styleUrl: './save-bar.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SaveBar {
  protected readonly sv = inject(PlannerSaved);
  private readonly st = inject(PlannerState);
  protected readonly naming = signal(false);
  private asNew = false;
  /** «Wien → Barcelona» */
  protected readonly def = computed(() => {
    const e = this.st.ends();
    return e ? e.from.label.split(',')[0] + ' → ' + e.to.label.split(',')[0] : '';
  });

  protected start(asNew: boolean): void {
    this.asNew = asNew;
    if (asNew) this.sv.forget();
    this.naming.set(true);
  }
  protected async ok(v: string): Promise<void> {
    const name = v.trim();
    if (!name) return;
    this.naming.set(false);
    await this.sv.save(name, this.asNew);
  }
  protected update(): void {
    void this.sv.save(this.sv.cur()?.name ?? this.def(), false);
  }
}
