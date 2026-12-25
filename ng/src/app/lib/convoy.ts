/* 👥 «Friends on the road»: plain rules for friends on the map – how long ago, standing or driving, the order of
   the list, the group code. The same rules as the old app (shim/app/convoy.js). */
import { distanceKm, type LatLng } from './km';

export interface Loc {
  user_id: string;
  lat: number;
  lng: number;
  speed?: number | null;
  updated_at: string;
  open_until?: string | null;
  road_until?: string | null;
  still_since?: string | null;
}
export interface Member {
  user_id: string;
  name?: string | null;
  joined_at?: string | null;
}

/** how often my point is sent (minutes), and from how many km a friend is «near» */
export const EVERY_MIN = [5, 15, 30] as const;
export const NEAR_KM = [10, 20, 50, 100] as const;

const MIN = 60_000;
const HOUR = 60;
const DAY = 1440;
const KMH = 3.6;
const DRIVING_KMH = 10;
const UNKNOWN_AFTER_MIN = 90;
const OLD_AFTER_MIN = 180;
const JUST_NOW_MIN = 2;
const FAR = 1e9;

/** how long ago: [number, unit] with unit now | min | h | d */
export function ago(t: string, now = Date.now()): [number, 'now' | 'min' | 'h' | 'd'] {
  const m = Math.round((now - +new Date(t)) / MIN);
  if (m < JUST_NOW_MIN) return [0, 'now'];
  if (m < HOUR) return [m, 'min'];
  if (m < DAY) return [Math.round(m / HOUR), 'h'];
  return [Math.round(m / DAY), 'd'];
}

export type Motion =
  { kind: 'stand'; minutes?: number } | { kind: 'road'; kmh?: number } | { kind: 'unknown' };

const till = (t?: string | null, now = Date.now()): boolean => !!t && +new Date(t) > now;

/** what the person picked comes first (open_until: standing, road_until: driving), then the GPS */
export function motion(l: Loc, now = Date.now()): Motion {
  if (till(l.open_until, now)) return { kind: 'stand' };
  if (till(l.road_until, now)) return { kind: 'road' };
  const at = +new Date(l.updated_at);
  if (now - at > UNKNOWN_AFTER_MIN * MIN) return { kind: 'unknown' };
  const kmh = Math.round((Number(l.speed) || 0) * KMH),
    since = l.still_since ? +new Date(l.still_since) : 0;
  if (kmh >= DRIVING_KMH) return { kind: 'road', kmh };
  if (since && since >= at - 1000) return { kind: 'road' };
  if (since) return { kind: 'stand', minutes: Math.max(1, Math.round((now - since) / MIN)) };
  return { kind: 'stand' };
}

export const isOld = (l: Loc | undefined, now = Date.now()): boolean =>
  !l || now - +new Date(l.updated_at) > OLD_AFTER_MIN * MIN;

export const initial = (n?: string | null): string =>
  (String(n ?? '?').trim()[0] ?? '?').toUpperCase();

export const kmTo = (me: LatLng | null, l?: Loc): number | null =>
  me && l ? distanceKm(me, [l.lat, l.lng]) : null;

/** me first, then the nearest */
export function ordered<T extends { mine: boolean; l?: Loc }>(rows: T[], me: LatLng | null): T[] {
  const d = (r: T): number => kmTo(me, r.l) ?? FAR;
  return [...rows].sort((a, b) => Number(b.mine) - Number(a.mine) || d(a) - d(b));
}

/** the code alone, or the whole invitation pasted: codes are 6 of 2-9, A-F, X, Y (convoy.sql) */
export function codeFrom(t: string): string {
  const u = String(t).trim().toUpperCase(),
    all = u.match(/(?<![A-Z0-9])[2-9A-FXY]{6}(?![A-Z0-9])/g);
  return all ? all[all.length - 1] : u.replace(/[^A-Z0-9]/g, '');
}

/** owner.sql: the longest-standing other member takes over; null when nobody is left */
export function nextOwner(members: Member[], me: string): Member | null {
  const rest = members
    .filter((m) => m.user_id !== me)
    .sort(
      (a, b) =>
        String(a.joined_at ?? '').localeCompare(String(b.joined_at ?? '')) ||
        a.user_id.localeCompare(b.user_id),
    );
  return rest[0] ?? null;
}
