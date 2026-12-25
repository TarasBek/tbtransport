/* 💾 Saving a file the app made (Excel report, backup): in the Android app through the share menu, in a browser as a download. */
import { Injectable, inject } from '@angular/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Device } from './device';
import { Photos } from './photo';

const KEEP_URL_MS = 60_000;

@Injectable({ providedIn: 'root' })
export class Files {
  private readonly device = inject(Device);
  private readonly photos = inject(Photos);

  async save(name: string, bytes: Uint8Array | string, type: string): Promise<void> {
    const blob = new Blob([bytes as BlobPart], { type });
    if (this.device.native) {
      const data = (await this.photos.toDataUrl(blob)).split(',')[1];
      const w = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache });
      try {
        await Share.share({ title: name, files: [w.uri] });
      } catch (e) {
        if (!/cancel/i.test(String((e as Error).message))) throw e;
      }
      return;
    }
    /* a browser downloads only through a link click; the link is never shown */
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(
      () => URL.revokeObjectURL(a.href),
      KEEP_URL_MS,
    ); /* the browser needs the address until the download starts */
  }
}
