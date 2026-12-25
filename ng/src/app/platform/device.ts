/* 📱 The phone. This folder is the only place that talks to Capacitor (and later to iOS). */
import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';

@Injectable({ providedIn: 'root' })
export class Device {
  /** true inside the Android app, false in a browser */
  readonly native = Capacitor.isNativePlatform();

  hasPlugin(name: string): boolean {
    return this.native && Capacitor.isPluginAvailable(name);
  }
}
