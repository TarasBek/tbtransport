/* 🔤 The PDF fonts (a small Roboto subset, SIL OFL), loaded once when the first document is made. */
import { Injectable } from '@angular/core';
import { type PdfFonts } from '../lib/pdf';

const CHUNK = 8192;

async function font(url: string): Promise<string> {
  const b = new Uint8Array(await (await fetch(url)).arrayBuffer());
  let s = '';
  for (let i = 0; i < b.length; i += CHUNK) s += String.fromCharCode(...b.subarray(i, i + CHUNK));
  return s;
}

@Injectable({ providedIn: 'root' })
export class Fonts {
  private loading: Promise<PdfFonts> | null = null;

  get(): Promise<PdfFonts> {
    this.loading ??= Promise.all([font('fonts/tb-sans.ttf'), font('fonts/tb-sans-bold.ttf')])
      .then(([regular, bold]) => ({ regular, bold }))
      .catch((e: unknown) => {
        this.loading = null;
        throw e;
      });
    return this.loading;
  }
}
