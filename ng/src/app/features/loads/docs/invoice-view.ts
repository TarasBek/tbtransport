/* The driver's invoice on screen – the same content as its PDF. */
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { type InvoiceDoc } from '../../../lib/docs.model';
import { dmy, money, party } from '../../../lib/pdf';
import { DocBlock } from './doc-block';

@Component({
  selector: 'tb-invoice-view',
  imports: [DocBlock],
  templateUrl: './invoice-view.html',
  styleUrl: './doc.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvoiceView {
  readonly doc = input.required<InvoiceDoc>();
  protected readonly dmy = dmy;
  protected readonly money = money;
  protected readonly party = party;
  protected readonly footer = computed(() => {
    const s = this.doc().seller;
    return [s.company, s.vat ? 'UID ' + s.vat : '', 'Erstellt mit TB Transport']
      .filter(Boolean)
      .join(' · ');
  });
}
