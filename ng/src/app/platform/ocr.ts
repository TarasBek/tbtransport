/* 🔤 Text on a photo, read on the phone (ML Kit, Java plugin TbOcr). Only in the Android app. */
import { Injectable, inject } from '@angular/core';
import { registerPlugin } from '@capacitor/core';
import { type OcrLine } from '../lib/receipt';
import { Device } from './device';

interface TbOcrPlugin {
  read(o: { data: string }): Promise<{ text: string; lines: OcrLine[] }>;
}
const TbOcr = registerPlugin<TbOcrPlugin>('TbOcr');

@Injectable({ providedIn: 'root' })
export class Ocr {
  private readonly device = inject(Device);

  get available(): boolean {
    return this.device.hasPlugin('TbOcr');
  }

  /** `dataUrl`: the photo as «data:image/jpeg;base64,…» */
  read(dataUrl: string): Promise<{ text: string; lines: OcrLine[] }> {
    return TbOcr.read({ data: dataUrl });
  }
}
