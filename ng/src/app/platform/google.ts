/* 🔑 Google sign-in inside the Android app: the phone's account picker (native TbGoogle plugin) gives an ID token. */
import { Injectable, inject } from '@angular/core';
import { registerPlugin } from '@capacitor/core';
import { Device } from './device';

interface TbGooglePlugin {
  signIn(o: { clientId: string; nonce: string }): Promise<{ idToken: string }>;
}
const TbGoogle = registerPlugin<TbGooglePlugin>('TbGoogle');

@Injectable({ providedIn: 'root' })
export class GoogleNative {
  private readonly device = inject(Device);

  /** inside the app (a browser signs in through Google's page instead) */
  get inApp(): boolean {
    return this.device.native;
  }
  /** an app too old to have the plugin */
  get available(): boolean {
    return this.device.hasPlugin('TbGoogle');
  }
  async idToken(clientId: string, nonceHash: string): Promise<string> {
    return (await TbGoogle.signIn({ clientId, nonce: nonceHash })).idToken;
  }
}
