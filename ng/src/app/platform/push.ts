/* 🔔 Notifications of the Android app (new versions, ideas). Only in the app; old app versions have none yet. */
import { Injectable, inject } from '@angular/core';
import { registerPlugin } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { Device } from './device';

export type PushState = 'granted' | 'denied' | 'web' | 'old';
interface TbThemePlugin {
  pushReady(): Promise<{ ready?: boolean }>;
}
const TbTheme = registerPlugin<TbThemePlugin>('TbTheme');
const IMPORTANCE_HIGH = 4;

@Injectable({ providedIn: 'root' })
export class Push {
  private readonly device = inject(Device);

  async state(): Promise<PushState> {
    if (!this.device.native) return 'web';
    try {
      if (!(await TbTheme.pushReady()).ready) return 'old';
      return (await PushNotifications.checkPermissions()).receive === 'granted'
        ? 'granted'
        : 'denied';
    } catch {
      return 'old';
    }
  }

  /** asks the phone, then registers; returns the new state */
  async enable(): Promise<PushState> {
    const s = await this.state();
    if (s === 'web' || s === 'old') return s;
    if (s !== 'granted' && (await PushNotifications.requestPermissions()).receive !== 'granted')
      return 'denied';
    await PushNotifications.createChannel({
      id: 'tb',
      name: 'TB Transport',
      importance: IMPORTANCE_HIGH,
    }).catch(() => undefined); /* exists already */
    await PushNotifications.register();
    return 'granted';
  }
}
