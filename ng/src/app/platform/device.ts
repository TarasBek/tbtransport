/* 📱 The phone. This folder is the only place that talks to Capacitor (and later to iOS). */
import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';

@Injectable({ providedIn: 'root' })
export class Device {
  /** true inside the Android app, false in a browser */
  readonly native = Capacitor.isNativePlatform();

  /** the Android app's build number (versionCode), 0 in a browser */
  async build(): Promise<number> {
    if (!this.native) return 0;
    const { App } = await import('@capacitor/app');
    return parseInt((await App.getInfo()).build, 10) || 0;
  }

  hasPlugin(name: string): boolean {
    return this.native && Capacitor.isPluginAvailable(name);
  }
}
