/* 🔄 A new version on the website: the page reloads once to take it (the Android app loads its pages from there). */
import { Injectable, inject } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { shouldReload } from '../lib/app-links';

const KEY = 'tbx-reloaded';

@Injectable({ providedIn: 'root' })
export class SiteVersion {
  /** the version this page was built as (meta tb-version, stamped by the build) */
  private readonly mine = inject(Meta).getTag('name="tb-version"')?.content ?? 'dev';

  async check(): Promise<void> {
    try {
      const r = await fetch('version.txt?t=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return;
      const v = (await r.text()).trim();
      if (!shouldReload(this.mine, v, sessionStorage.getItem(KEY))) return;
      sessionStorage.setItem(KEY, v);
      location.reload();
    } catch {
      /* offline: the next check will do */
    }
  }
}
