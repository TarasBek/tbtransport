/* 📬 «The client has the documents»: followed by the tracking number, or the day set by hand; the days to pay are
   counted from it. */
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { Toasts } from '../../../core/toasts';
import { Tracking } from '../../../core/tracking';
import { todayIso } from '../../../lib/dates';
import { parcelKey, parcelUrl } from '../../../lib/parcel';
import { Button } from '../../../shared/button/button';
import { Field } from '../../../shared/field/field';
import { TbDatePipe } from '../../../shared/pipes/date.pipe';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { Sheet } from '../../../shared/sheet/sheet';
import { BillsService } from './bills.service';

@Component({
  selector: 'tb-docs-got',
  templateUrl: './docs-got.html',
  styleUrl: './docs-got.css',
  imports: [Button, Field, Sheet, TPipe, TbDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocsGot {
  readonly no = input.required<string>();
  readonly closed = output<void>();
  private readonly service = inject(BillsService);
  private readonly tracking = inject(Tracking);
  private readonly toasts = inject(Toasts);
  protected readonly today = todayIso();
  private readonly made = computed(() => this.service.find(this.no()));
  protected readonly known = computed(() => this.made()?.bill.got ?? '');
  protected readonly parcel = computed(() => this.tracking.parcels()[this.made()?.id ?? '']);
  protected readonly value = linkedSignal(
    () => this.known() || this.parcel()?.delivered || this.today,
  );
  protected readonly num = signal('');
  protected readonly busy = signal(false);
  protected readonly problem = signal('');
  protected readonly stateKey = parcelKey;
  protected readonly url = parcelUrl;

  protected async follow(): Promise<void> {
    const id = this.made()?.id,
      num = this.num().trim();
    if (!id || !num) return;
    this.busy.set(true);
    this.problem.set((await this.tracking.follow(num, id, this.no())) ?? '');
    this.busy.set(false);
  }

  protected async stop(): Promise<void> {
    const id = this.made()?.id;
    if (id) await this.tracking.stop(id).catch(() => this.toasts.show('bill.gotFail'));
  }

  protected async save(day: string): Promise<void> {
    try {
      await this.service.setGot(this.no(), day);
      this.closed.emit();
    } catch {
      this.toasts.show('bill.gotFail');
    }
  }
}
