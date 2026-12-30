/* 📬 «The client has the documents»: the day they arrived; the days to pay are counted from it. */
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { Toasts } from '../../../core/toasts';
import { todayIso } from '../../../lib/dates';
import { Button } from '../../../shared/button/button';
import { Field } from '../../../shared/field/field';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { Sheet } from '../../../shared/sheet/sheet';
import { BillsService } from './bills.service';

@Component({
  selector: 'tb-docs-got',
  template: `
    <tb-sheet [heading]="'📬 ' + no()" (closed)="closed.emit()">
      <tb-field [label]="'bill.gotDay' | t">
        <input
          #day
          type="date"
          data-f="gotDay"
          [value]="value()"
          [max]="today"
          (input)="value.set(day.value)"
        />
      </tb-field>
      <div class="row">
        <tb-button wide [disabled]="!value()" (pressed)="save(value())">{{
          'common.save' | t
        }}</tb-button>
        @if (known()) {
          <tb-button kind="ghost" wide (pressed)="save('')">{{ 'bill.gotNot' | t }}</tb-button>
        }
      </div>
    </tb-sheet>
  `,
  styles: `
    .row {
      display: grid;
      gap: var(--sp-2);
      margin-top: var(--sp-3);
    }
  `,
  imports: [Button, Field, Sheet, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocsGot {
  readonly no = input.required<string>();
  readonly closed = output<void>();
  private readonly service = inject(BillsService);
  private readonly toasts = inject(Toasts);
  protected readonly today = todayIso();
  protected readonly known = computed(() => this.service.find(this.no())?.bill.got ?? '');
  protected readonly value = linkedSignal(() => this.known() || this.today);

  protected async save(day: string): Promise<void> {
    try {
      await this.service.setGot(this.no(), day);
      this.closed.emit();
    } catch {
      this.toasts.show('bill.gotFail');
    }
  }
}
