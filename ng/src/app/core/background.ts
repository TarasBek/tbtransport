/* 📡 Seeing each other while the app is closed (Android only): the phone gets its own key that can only send
   a position (tb_devices, nearby.sql), and the background service gets it. */
import { Injectable, inject } from '@angular/core';
import { Nearby } from '../platform/nearby';
import { Auth } from './auth';
import { APP_CONFIG } from './config';
import { MyPlace } from './my-place';
import { KEYS, LocalSettings } from './storage';
import { SUPABASE } from './supabase';

const KEY_BYTES = 32;
/** a running load: the position every 5 minutes */
const LOAD_EVERY_MIN = 5;
const HEX = 16;
const hex = (b: Uint8Array): string =>
  Array.from(b, (x) => x.toString(HEX).padStart(2, '0')).join('');

/** the notification texts while a load is in the vehicle (t = translate) */
export const loadLiveTexts = (t: (key: string) => string): Record<string, string> => ({
  title: t('loads.live.notify'),
  body: t('loads.live.notifyBody'),
  stop: t('grp.bg.stop'),
  chBg: t('grp.bg.chBg'),
  chNear: t('grp.bg.chNear'),
  near: t('grp.bg.near1') + ': {name}, ~{km} km',
  nearBody: t('grp.bg.nearBody'),
});

@Injectable({ providedIn: 'root' })
export class Background {
  private readonly sb = inject(SUPABASE);
  private readonly auth = inject(Auth);
  private readonly cfg = inject(APP_CONFIG);
  private readonly nearby = inject(Nearby);
  private readonly place = inject(MyPlace);
  private readonly settings = inject(LocalSettings);

  get available(): boolean {
    return this.nearby.available;
  }

  /** on for friends (when it runs only for a load, friends see nothing, so it counts as off) */
  async on(): Promise<boolean> {
    const u = this.auth.user();
    return !!u && !this.settings.get(KEYS.nbLoads) && this.nearby.runs(u.id);
  }

  /** running at all (for friends or for a load) */
  async runs(): Promise<boolean> {
    const u = this.auth.user();
    return !!u && this.nearby.runs(u.id);
  }

  /** texts: the notification texts, already translated; forLoad: only the running load sees it (until delivery) */
  async start(texts: Record<string, string>, forLoad = false): Promise<void> {
    const user = this.auth.user()?.id;
    if (!user) throw new Error('not_signed_in');
    const key = hex(crypto.getRandomValues(new Uint8Array(KEY_BYTES)));
    const hash = hex(
      new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))),
    );
    const { error } = await this.sb
      .from('tb_devices')
      .insert({ key_hash: hash, user_id: user, ...(forLoad ? { loads_only: true } : {}) });
    if (error) throw error;
    try {
      await this.nearby.start({
        key,
        url: this.cfg.supabaseUrl,
        api: this.cfg.supabaseKey,
        user,
        every: forLoad ? LOAD_EVERY_MIN : this.place.every(),
        km: this.place.nearKm(),
        texts,
      });
    } catch (e) {
      await this.sb.from('tb_devices').delete().eq('key_hash', hash);
      throw e;
    }
    const old = this.settings.get(KEYS.nbHash);
    this.settings.set(KEYS.nbHash, hash);
    if (forLoad) this.settings.set(KEYS.nbLoads, '1');
    else this.settings.remove(KEYS.nbLoads);
    if (old) await this.sb.from('tb_devices').delete().eq('key_hash', old);
    await this.nearby.keepAlive();
  }

  async stop(): Promise<void> {
    this.settings.remove(KEYS.nbLoads);
    await this.nearby.stop();
    const h = this.settings.get(KEYS.nbHash);
    if (!h) return;
    this.settings.remove(KEYS.nbHash);
    await this.sb.from('tb_devices').delete().eq('key_hash', h);
  }
}
