/* 🖼 Photos before they leave the phone: at most 2000 px on the long side, JPEG – receipts stay readable, uploads stay small. */
import { Injectable } from '@angular/core';

const MAX_SIDE = 2000;
const QUALITY = 0.85;
const READING_QUALITY = 0.92;
const READING_FILTER = 'grayscale(1) contrast(1.6)';

@Injectable({ providedIn: 'root' })
export class Photos {
  /** a smaller JPEG of the photo; the original when the phone cannot draw it */
  async shrink(file: Blob, maxSide = MAX_SIDE, quality = QUALITY): Promise<Blob> {
    try {
      const img = await createImageBitmap(file);
      const k = Math.min(1, maxSide / Math.max(img.width, img.height));
      const canvas = new OffscreenCanvas(Math.round(img.width * k), Math.round(img.height * k));
      const g = canvas.getContext('2d');
      if (!g) return file;
      g.fillStyle = '#fff'; /* transparent PNGs get a white paper background */
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.drawImage(img, 0, 0, canvas.width, canvas.height);
      return await canvas.convertToBlob({ type: 'image/jpeg', quality });
    } catch {
      return file;
    }
  }

  /** the photo for a second try at reading its text: grey, more contrast (pale thermal paper), turned by quarter turns */
  async forReading(file: Blob, quarterTurns = 0): Promise<Blob> {
    const img = await createImageBitmap(file);
    const lying = quarterTurns % 2 === 1;
    const canvas = new OffscreenCanvas(
      lying ? img.height : img.width,
      lying ? img.width : img.height,
    );
    const g = canvas.getContext('2d');
    if (!g) return file;
    g.filter = READING_FILTER;
    g.translate(canvas.width / 2, canvas.height / 2);
    g.rotate((quarterTurns * Math.PI) / 2);
    g.drawImage(img, -img.width / 2, -img.height / 2);
    return canvas.convertToBlob({ type: 'image/jpeg', quality: READING_QUALITY });
  }

  /** «data:image/jpeg;base64,…» → Blob (pages from the document scanner) */
  async fromDataUrl(url: string): Promise<Blob> {
    return (await fetch(url)).blob();
  }

  toDataUrl(b: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(r.error);
      r.readAsDataURL(b);
    });
  }
}
