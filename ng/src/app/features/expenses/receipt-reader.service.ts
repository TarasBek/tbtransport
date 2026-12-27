/* 📷 Reading a receipt: the phone's scanner (or a photo), then the AI; without internet the phone recognises the text
   and the receipt parser looks for the fields. */
import { Injectable, inject } from '@angular/core';
import { isSideways, parseReceipt, type Receipt } from '../../lib/receipt';
import { fromAi, isDoubtful } from '../../lib/receipt/ai';
import { ReceiptAi } from '../../core/receipt-ai';
import { todayIso } from '../../lib/dates';
import { Ocr } from '../../platform/ocr';
import { Photos } from '../../platform/photo';
import { Scanner } from '../../platform/scanner';

export interface ReadReceipt {
  receipt: Receipt;
  photo: Blob;
  found: number;
  /** the numbers on it do not add up: the person should compare them */
  doubt: boolean;
}

/** ML Kit wants letters of 16 px and more: small print on a long receipt needs the big picture */
const READ_SIDE = 3200;
const READ_QUALITY = 0.92;
/** the AI looks at no more than this; bigger only costs time */
const AI_SIDE = 2576;
const AI_QUALITY = 0.85;
/** a photo lying on its side: a quarter turn right, else left */
const SIDEWAYS_TURNS = [1, 3];

const foundIn = (r: Receipt): number =>
  (['amount', 'date', 'liters', 'vendor'] as const).filter((k) => r[k]).length;

@Injectable({ providedIn: 'root' })
export class ReceiptReader {
  private readonly ocr = inject(Ocr);
  private readonly ai = inject(ReceiptAi);
  private readonly scanner = inject(Scanner);
  private readonly photos = inject(Photos);

  /** the AI works everywhere, the phone's own text recognition only in the Android app */
  get available(): boolean {
    return this.ocr.available || this.ai.available;
  }
  get hasScanner(): boolean {
    return this.scanner.available;
  }

  /** null when the user cancelled; `file`: a photo picked instead of scanning */
  async read(file?: File): Promise<ReadReceipt | null> {
    const raw = file ?? (await this.scanOne());
    if (!raw) return null;
    const { receipt, doubt } = await this.fields(raw);
    return { receipt, doubt, photo: await this.photos.shrink(raw), found: foundIn(receipt) };
  }

  private async fields(raw: Blob): Promise<{ receipt: Receipt; doubt: boolean }> {
    const small = await this.photos.shrink(raw, AI_SIDE, AI_QUALITY);
    const answer = await this.ai.read(await this.photos.toDataUrl(small));
    const receipt = answer ? fromAi(answer, todayIso()) : {};
    const doubt = !!answer && isDoubtful(answer);
    if ((receipt.amount && receipt.date) || !this.ocr.available) return { receipt, doubt };
    /* no answer, or something is missing: the phone fills the gaps, from the sharp picture */
    const own = await this.recognise(await this.photos.shrink(raw, READ_SIDE, READ_QUALITY));
    return { receipt: { ...own, ...receipt }, doubt };
  }

  /** a second try only when the sum or the date is missing; it fills the gaps of the first one */
  private async recognise(photo: Blob): Promise<Receipt> {
    const first = await this.readText(photo);
    if (first.receipt.amount && first.receipt.date && !first.sideways) return first.receipt;
    let best = first.sideways ? {} : first.receipt;
    for (const turns of first.sideways ? SIDEWAYS_TURNS : [0]) {
      try {
        const next = (await this.readText(await this.photos.forReading(photo, turns))).receipt;
        if (!first.sideways) best = { ...next, ...best };
        else if (foundIn(next) > foundIn(best)) best = next;
      } catch {
        break; /* the second try is a bonus: what the first one read stays */
      }
    }
    return foundIn(best) ? best : first.receipt;
  }

  private async readText(photo: Blob): Promise<{ receipt: Receipt; sideways: boolean }> {
    const r = await this.ocr.read(await this.photos.toDataUrl(photo));
    return { receipt: parseReceipt(r.text, r.lines, todayIso()), sideways: isSideways(r.lines) };
  }

  private async scanOne(): Promise<Blob | null> {
    const pages = await this.scanner.scan(1);
    return pages[0] ? this.photos.fromDataUrl(pages[0]) : null;
  }
}
