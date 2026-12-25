/* 📡 The Android background service (NearbyPlugin.java): sends the position while the app is closed and
   tells when a friend is near. Only here does code talk to it. */
import { Injectable, inject } from '@angular/core';
import { registerPlugin } from '@capacitor/core';
import { Device } from './device';

export interface NearbyStart {
  key: string;
  url: string;
  api: string;
  user: string;
  every: number;
  km: number;
  texts: Record<string, string>;
}
interface TbNearbyPlugin {
  status(): Promise<{ on?: boolean; user?: string }>;
  start(o: NearbyStart): Promise<void>;
  stop(): Promise<void>;
  config(o: { every: number; km: number }): Promise<void>;
  pause(o: { until: number }): Promise<void>;
  keepAlive(): Promise<void>;
}
const TbNearby = registerPlugin<TbNearbyPlugin>('TbNearby');

@Injectable({ providedIn: 'root' })
export class Nearby {
  private readonly device = inject(Device);

  get available(): boolean {
    return this.device.hasPlugin('TbNearby');
  }
  /** running for this account */
  async runs(user: string): Promise<boolean> {
    if (!this.available) return false;
    const r = await TbNearby.status().catch(() => null); /* no answer = not running */
    return !!r?.on && r.user === user;
  }
  start(o: NearbyStart): Promise<void> {
    return TbNearby.start(o);
  }
  async stop(): Promise<void> {
    if (this.available) await TbNearby.stop().catch(() => undefined); /* already stopped */
  }
  async config(every: number, km: number): Promise<void> {
    if (this.available)
      await TbNearby.config({ every, km }).catch(() => undefined); /* not running */
  }
  async pause(until: number): Promise<void> {
    if (this.available) await TbNearby.pause({ until }).catch(() => undefined); /* not running */
  }
  async keepAlive(): Promise<void> {
    if (this.available) await TbNearby.keepAlive().catch(() => undefined); /* older app */
  }
}
