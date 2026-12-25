/* 📍 My own point for friends («Friends on the road»): send it, hide, say «standing» or «driving».
   Only the last point is kept (tb_locations), no history. */
import { Injectable, inject } from '@angular/core';
import { EVERY_MIN, NEAR_KM } from '../lib/convoy';
import { Geo } from '../platform/geo';
import { Nearby } from '../platform/nearby';
import { Auth } from './auth';
import { KEYS, LocalSettings, nickKey } from './storage';
import { StatusStore } from './status-store';
import { SUPABASE } from './supabase';

const MIN = 60_000;
const HOUR = 3_600_000;
const GRACE_MS = 5_000;
const NAME_MAX = 40;
const STAND_HOURS = 12;
const ROAD_HOURS = 2;

@Injectable({ providedIn: 'root' })
export class MyPlace {
  private readonly sb = inject(SUPABASE);
  private readonly auth = inject(Auth);
  private readonly geo = inject(Geo);
  private readonly nearby = inject(Nearby);
  private readonly settings = inject(LocalSettings);
  private readonly status = inject(StatusStore);

  hidden(): boolean {
    const t = Number(this.settings.get(KEYS.cvHide)) || 0;
    return t > Date.now();
  }
  every(): number {
    return this.pick(KEYS.cvMin, EVERY_MIN, EVERY_MIN[0]);
  }
  nearKm(): number {
    return this.pick(KEYS.cvKm, NEAR_KM, NEAR_KM[1]);
  }
  async setEvery(min: number, km: number): Promise<void> {
    this.settings.set(KEYS.cvMin, String(min));
    this.settings.set(KEYS.cvKm, String(km));
    await this.nearby.config(min, km);
  }

  /** the name chosen here; else the status page's; else the e-mail */
  myName(): string {
    const uid = this.uid(),
      nick = this.settings.get(nickKey(uid)) ?? this.status.state()?.name?.trim();
    return String(nick || (this.auth.user()?.email ?? '?').split('@')[0]).slice(0, NAME_MAX);
  }
  rememberName(name: string): void {
    this.settings.set(nickKey(this.uid()), name);
  }

  /** sends my point; without force at most once in «every» minutes and only when I am in a group */
  async send(force: boolean): Promise<[number, number] | null> {
    if (this.hidden() || document.hidden) return null;
    if (!force && !(Number(this.settings.get(KEYS.cvGroups)) > 0)) return null;
    const last = Number(this.settings.get(KEYS.cvAt)) || 0;
    if (!force && Date.now() - last < this.every() * MIN - GRACE_MS) return null;
    const c = await this.geo.fix();
    const { error } = await this.sb.from('tb_locations').upsert({
      user_id: this.uid(),
      name: this.myName(),
      lat: c.lat,
      lng: c.lng,
      speed: c.speed,
      heading: c.heading,
      acc: c.acc,
      updated_at: new Date().toISOString(),
    });
    if (!error) this.settings.set(KEYS.cvAt, String(Date.now()));
    return [c.lat, c.lng];
  }

  /** only the map changes, nobody gets a notification */
  async mode(kind: 'stand' | 'road'): Promise<void> {
    const to = (h: number): string => new Date(Date.now() + h * HOUR).toISOString();
    const { error } = await this.sb
      .from('tb_locations')
      .update(
        kind === 'stand'
          ? { open_until: to(STAND_HOURS), road_until: null }
          : { open_until: null, road_until: to(ROAD_HOURS) },
      )
      .eq('user_id', this.uid());
    if (error) throw error;
  }

  /** nobody sees me and I see nobody; my point is deleted */
  async hide(hours: number): Promise<void> {
    const until = Date.now() + hours * HOUR;
    this.settings.set(KEYS.cvHide, String(until));
    await this.nearby.pause(until);
    await this.forget();
  }
  async show(): Promise<void> {
    this.settings.remove(KEYS.cvHide);
    await this.nearby.pause(0);
  }
  /** deletes my point (hidden, or no groups left) */
  async forget(): Promise<void> {
    await this.sb.from('tb_locations').delete().eq('user_id', this.uid());
    this.settings.remove(KEYS.cvAt);
  }

  private pick(
    k: typeof KEYS.cvMin | typeof KEYS.cvKm,
    list: readonly number[],
    d: number,
  ): number {
    const n = Number(this.settings.get(k));
    return list.includes(n) ? n : d;
  }
  private uid(): string {
    const u = this.auth.user();
    if (!u) throw new Error('not_signed_in');
    return u.id;
  }
}
