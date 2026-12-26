/* 🔗 Links that open the Android app (tbtransport://join/CODE): while it runs, and the one that started it. */
import { Injectable, inject } from '@angular/core';
import { Device } from './device';

const SEEN = 'tb_join_url';

@Injectable({ providedIn: 'root' })
export class AppLinks {
  private readonly device = inject(Device);

  async listen(got: (url: string) => void): Promise<void> {
    if (!this.device.native) return;
    const { App } = await import('@capacitor/app');
    await App.addListener('appUrlOpen', (e) => got(e.url));
    /* the link that started the app stays there after a reload: take it once */
    const l = await App.getLaunchUrl();
    if (l?.url && sessionStorage.getItem(SEEN) !== l.url) {
      sessionStorage.setItem(SEEN, l.url);
      got(l.url);
    }
  }
}
