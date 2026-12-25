/* 📷 Reading a receipt: the phone's scanner (or a photo), then text recognition, then the receipt parser. */
import { Injectable, inject } from '@angular/core';
import { parseReceipt, type Receipt } from '../../lib/receipt';
import { todayIso } from '../../lib/dates';
import { Ocr } from '../../platform/ocr';
import { Photos } from '../../platform/photo';
import { Scanner } from '../../platform/scanner';

export interface ReadReceipt {
  receipt: Receipt;
  photo: Blob;
  found: number;
}

@Injectable({ providedIn: 'root' })
export class ReceiptReader {
  private readonly ocr = inject(Ocr);
  private readonly scanner = inject(Scanner);
  private readonly photos = inject(Photos);

  /** text recognition works only in the Android app */
  get available(): boolean {
    return this.ocr.available;
  }
  get hasScanner(): boolean {
    return this.scanner.available;
  }

  /** null when the user cancelled; `file`: a photo picked instead of scanning */
  async read(file?: File): Promise<ReadReceipt | null> {
    const raw = file ?? (await this.scanOne());
    if (!raw) return null;
    const photo = await this.photos.shrink(raw);
    const r = await this.ocr.read(await this.photos.toDataUrl(photo));
    const receipt = parseReceipt(r.text, r.lines, todayIso());
    const found = (['amount', 'date', 'liters', 'vendor'] as const).filter(
      (k) => receipt[k],
    ).length;
    return { receipt, photo, found };
  }

  private async scanOne(): Promise<Blob | null> {
    const pages = await this.scanner.scan(1);
    return pages[0] ? this.photos.fromDataUrl(pages[0]) : null;
  }
}
