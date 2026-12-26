/* The dates of a cadence: only the first day (start), only the last (finish), or both (change, add an old one).
   Checks and saves by itself; `done` when saved. */
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { Cadences } from '../../../core/cadences';
import { errorCode } from '../../../core/errors';
import { type Params } from '../../../core/i18n';
import { type Cadence } from '../../../lib/cadence';
import { todayIso } from '../../../lib/dates';
import { Button } from '../../../shared/button/button';
import { Field } from '../../../shared/field/field';
import { TPipe } from '../../../shared/pipes/t.pipe';

export type FormKind = 'start' | 'finish' | 'both';

@Component({
  selector: 'tb-cadence-form',
  templateUrl: './cadence-form.html',
  styleUrl: './cadence-form.css',
  imports: [Button, Field, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadenceForm {
  private readonly cadences = inject(Cadences);
  readonly kind = input.required<FormKind>();
  /** the one to finish or change; null: a new one */
  readonly cadence = input<Cadence | null>(null);
  readonly done = output<void>();
  readonly cancelled = output<void>();

  protected readonly today = todayIso();
  protected readonly from = linkedSignal(
    () => this.cadence()?.from ?? (this.kind() === 'start' ? this.today : ''),
  );
  protected readonly to = linkedSignal(() =>
    this.kind() === 'finish' ? this.today : (this.cadence()?.to ?? ''),
  );
  protected readonly busy = signal(false);
  protected readonly error = signal<{ key: string; params?: Params } | null>(null);

  protected async save(): Promise<void> {
    if (this.kind() === 'finish' && !this.to()) return this.error.set({ key: 'cad.err.to' });
    this.busy.set(true);
    try {
      const wrong = await this.cadences.save(
        { from: this.from(), to: this.to() },
        this.cadence()?.id,
      );
      this.error.set(wrong ? { key: wrong } : null);
      if (!wrong) this.done.emit();
    } catch (e) {
      this.error.set({ key: 'expenses.msg.failed', params: { code: errorCode(e) } });
    } finally {
      this.busy.set(false);
    }
  }
}
