/* Makes the PDF of a document and hands it to the phone (share sheet) or the browser (download). */
import { Injectable, inject } from '@angular/core';
import { Fonts } from '../../../core/fonts';
import { type AnyDoc } from '../../../lib/docs.model';
import { orderPdf } from '../../../lib/pdf';
import { ecmrPdf } from '../../../lib/pdf-ecmr';
import { invoicePdf } from '../../../lib/pdf-invoice';
import { Files } from '../../../platform/files';

const fileName = (s: string): string =>
  s
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

@Injectable({ providedIn: 'root' })
export class DocPdf {
  private readonly fonts = inject(Fonts);
  private readonly files = inject(Files);

  async save(d: AnyDoc, name: string): Promise<void> {
    const f = await this.fonts.get();
    const bytes =
      d.kind === 'order'
        ? orderPdf(d.doc, f)
        : d.kind === 'invoice'
          ? invoicePdf(d.doc, f)
          : ecmrPdf(d.doc, f);
    await this.files.save(fileName(name) + '.pdf', bytes, 'application/pdf');
  }
}
