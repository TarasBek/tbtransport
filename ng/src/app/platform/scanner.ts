/* 📄 Document scanner of the phone (ML Kit, Java plugin TbDocScan): finds the paper's edges and straightens it. */
import { Injectable, inject } from '@angular/core';
import { registerPlugin } from '@capacitor/core';
import { Device } from './device';

interface TbDocScanPlugin {
  scan(o: { pages: number; gallery: boolean }): Promise<{ pages: string[] }>;
}
const TbDocScan = registerPlugin<TbDocScanPlugin>('TbDocScan');

@Injectable({ providedIn: 'root' })
export class Scanner {
  private readonly device = inject(Device);

  /** false in a browser: then the screen offers a normal photo or file instead */
  get available(): boolean {
    return this.device.hasPlugin('TbDocScan');
  }

  /** scanned pages as JPEG data URLs; empty when the user cancelled */
  async scan(pages = 1): Promise<string[]> {
    try {
      return (await TbDocScan.scan({ pages, gallery: true })).pages;
    } catch (e) {
      if (/cancel/i.test(String((e as { message?: string }).message))) return [];
      throw e;
    }
  }
}
