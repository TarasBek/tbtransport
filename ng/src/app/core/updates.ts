/* 🔄 «Check for updates» (Android app): the newest release on GitHub against the build on the phone. */
import { Injectable, inject } from '@angular/core';
import { Device } from '../platform/device';

const APK_URL = 'https://github.com/TarasBek/tbtransport/releases/latest/download/TB-Transport.apk';
const PLAY_URL = 'https://play.google.com/store/apps/details?id=at.tbtransport.app';
const RELEASES = 'https://api.github.com/repos/TarasBek/tbtransport/releases/latest';

/** «v1.57» → 57 (the build number, as the old app reads it) */
export const buildOfTag = (tag: string): number =>
  parseInt(String(tag || '').replace(/^v1\./, ''), 10) || 0;

@Injectable({ providedIn: 'root' })
export class Updates {
  private readonly device = inject(Device);

  /** where this phone gets a new version: Google Play forbids any other way for its own build */
  readonly fromPlay = this.device.fromPlay;
  readonly url = this.fromPlay ? PLAY_URL : APK_URL;

  /** the build on this phone (0 in a browser) */
  mine(): Promise<number> {
    return this.device.build();
  }

  /** mine and the newest build; throws when GitHub cannot be reached */
  async check(): Promise<{ mine: number; latest: number }> {
    const mine = await this.device.build();
    const r = await fetch(RELEASES + '?t=' + Date.now(), {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store',
    });
    if (!r.ok) throw new Error('GitHub ' + r.status);
    const rel = (await r.json()) as { tag_name?: string };
    return { mine, latest: buildOfTag(rel.tag_name ?? '') };
  }
}
