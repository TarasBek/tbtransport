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

  /** the phone has not been asked yet */
  async canAsk(): Promise<boolean> {
    if ((await this.state()) === 'old' || !this.device.native) return false;
    const p = (await PushNotifications.checkPermissions()).receive;
    return p === 'prompt' || p === 'prompt-with-rationale';
  }

  /** the phone's key for notifications (to save it), and taps on notifications */
  async listen(
    token: (t: string) => void,
    tap: (data: Record<string, string>) => void,
  ): Promise<void> {
    if (!this.device.native) return;
    await PushNotifications.addListener('registration', (t) => token(t.value));
    await PushNotifications.addListener('pushNotificationActionPerformed', (a) =>
      tap((a.notification.data ?? {}) as Record<string, string>),
    );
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
