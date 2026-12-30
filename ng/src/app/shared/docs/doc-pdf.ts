/* Makes the PDF of a document and hands it to the phone (share sheet) or the browser (download). */
import { Injectable, inject } from '@angular/core';
import { Fonts } from '../../core/fonts';
import { type AnyDoc } from '../../lib/docs.model';
import { billPdf } from '../../lib/pdf-bill';
import { orderPdf, type PdfFonts } from '../../lib/pdf';
import { ecmrPdf } from '../../lib/pdf-ecmr';
import { invoicePdf } from '../../lib/pdf-invoice';
import { Files } from '../../platform/files';

const fileName = (s: string): string =>
  s
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function pdfOf(d: AnyDoc, f: PdfFonts): Uint8Array {
  switch (d.kind) {
    case 'order':
      return orderPdf(d.doc, f);
    case 'invoice':
      return invoicePdf(d.doc, f);
    case 'bill':
      return billPdf(d.doc, f);
    case 'ecmr':
      return ecmrPdf(d.doc, f);
  }
}

@Injectable({ providedIn: 'root' })
export class DocPdf {
  private readonly fonts = inject(Fonts);
  private readonly files = inject(Files);

  async save(d: AnyDoc, name: string): Promise<void> {
    const f = await this.fonts.get();
    await this.files.save(fileName(name) + '.pdf', pdfOf(d, f), 'application/pdf');
  }
}
