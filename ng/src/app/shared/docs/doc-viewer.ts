/* A document over the screen: its name, «PDF», «✕», and the document itself. Back button closes it. */
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Toasts } from '../../core/toasts';
import { type AnyDoc } from '../../lib/docs.model';
import { BackButton } from '../../platform/back-button';
import { Button } from '../button/button';
import { TPipe } from '../pipes/t.pipe';
import { DocPdf } from './doc-pdf';
import { BillView } from './bill-view';
import { EcmrView } from './ecmr-view';
import { InvoiceView } from './invoice-view';
import { OrderView } from './order-view';

@Component({
  selector: 'tb-doc-viewer',
  imports: [TPipe, Button, BillView, OrderView, InvoiceView, EcmrView],
  templateUrl: './doc-viewer.html',
  styleUrl: './doc-viewer.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocViewer {
  readonly doc = input.required<AnyDoc>();
  readonly name = input.required<string>();
  /** shows «✏️»: only a document that may still be changed */
  readonly editable = input(false);
  readonly edit = output<void>();
  /** the words of the delete button under an editable document */
  readonly deleteLabel = input('');
  readonly remove = output<void>();
  readonly closed = output<void>();
  private readonly pdf = inject(DocPdf);
  private readonly toasts = inject(Toasts);
  protected readonly busy = signal(false);
  protected readonly order = computed(() => {
    const d = this.doc();
    return d.kind === 'order' ? d.doc : null;
  });
  protected readonly invoice = computed(() => {
    const d = this.doc();
    return d.kind === 'invoice' ? d.doc : null;
  });
  protected readonly bill = computed(() => {
    const d = this.doc();
    return d.kind === 'bill' ? d.doc : null;
  });
  protected readonly ecmr = computed(() => {
    const d = this.doc();
    return d.kind === 'ecmr' ? d.doc : null;
  });

  constructor() {
    const off = inject(BackButton).onBack(() => (this.closed.emit(), true));
    inject(DestroyRef).onDestroy(off);
  }

  protected async save(): Promise<void> {
    this.busy.set(true);
    try {
      await this.pdf.save(this.doc(), this.name());
    } catch {
      this.toasts.show('docs.pdfFail');
    } finally {
      this.busy.set(false);
    }
  }
}
