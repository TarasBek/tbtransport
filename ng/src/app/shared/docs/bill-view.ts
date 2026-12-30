/* The invoice made from journal trips, on screen – the same content as its PDF. */
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  buyerLines,
  cutText,
  dueText,
  eurDe,
  footRows,
  senderLine,
  serviceText,
} from '../../lib/bill';
import { type InvoiceDoc } from '../../lib/docs.model';
import { dmy } from '../../lib/pdf';

@Component({
  selector: 'tb-bill-view',
  templateUrl: './bill-view.html',
  styleUrls: ['./doc.css', './bill-view.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BillView {
  readonly doc = input.required<InvoiceDoc>();
  protected readonly dmy = dmy;
  protected readonly eur = eurDe;
  protected readonly cutText = cutText;
  protected readonly buyer = computed(() => buyerLines(this.doc().buyer));
  protected readonly sender = computed(() => {
    const s = this.doc().seller;
    return (s.company || s.name) + ' ' + senderLine(s);
  });
  protected readonly service = computed(() => serviceText(this.doc()));
  protected readonly due = computed(() => dueText(this.doc()));
  protected readonly foot = computed(() => footRows(this.doc()));
}
