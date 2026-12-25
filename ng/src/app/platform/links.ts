/* 🔗 Opening other apps: maps, phone, WhatsApp, share sheet. */
import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Links {
  /** Google Maps search for a place name or «lat,lng» */
  mapsSearch(query: string): string {
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query);
  }

  /** opens an address outside the app (the phone's browser) */
  open(url: string): void {
    window.open(url, '_blank', 'noopener');
  }

  /** puts text on the clipboard; false when the phone refused (then the user copies it from the box) */
  async copy(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }

  /** the phone's share sheet; false when there is none (then the screen copies the text) */
  async share(title: string, text: string, url?: string): Promise<boolean> {
    if (!navigator.share) return false;
    await navigator.share({ title, text, url });
    return true;
  }
}
