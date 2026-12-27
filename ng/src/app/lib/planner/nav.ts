/* 🧭 The planned route in the driver's navigation app: Google Maps, Mapy.com (speed cameras) or Waze.
   Mapy.com: https://developer.mapy.com/further-uses-of-mapycz/mapy-cz-url/ – «lon,lat», up to 15 points, no «avoid tolls»,
   so toll-free parts go through points of the detour. Waze: https://developers.google.com/waze/deeplinks – takes only
   the destination and starts where the phone is, so a stop on the way gets a link of its own. */
import { type LatLng } from '../km';
import { c5, type Ends, type GmLink, wholePoints } from './gmaps';
import { avList } from './plan';
import { type Plan } from './model';

export const NAV_APPS = [
  ['google', 'Google Maps'],
  ['mapy', 'Mapy.com'],
  ['waze', 'Waze'],
] as const;
export type NavApp = (typeof NAV_APPS)[number][0];
export const asNavApp = (v: string | null): NavApp =>
  NAV_APPS.find(([id]) => id === v)?.[0] ?? 'google';
export const navName = (app: NavApp): string => NAV_APPS.find(([id]) => id === app)?.[1] ?? '';

const MAPY_MAX = 15;
const lonLat = (p: LatLng): string => p[1].toFixed(5) + ',' + p[0].toFixed(5);

export const mapyUrl = (a: LatLng, b: LatLng, wp: LatLng[]): string =>
  'https://mapy.com/fnc/v1/route?mapset=traffic&start=' +
  lonLat(a) +
  '&end=' +
  lonLat(b) +
  '&routeType=car_fast_traffic' +
  (wp.length
    ? '&waypoints=' + encodeURIComponent(wp.slice(0, MAPY_MAX).map(lonLat).join(';'))
    : '');

export const wazeUrl = (to: LatLng): string =>
  'https://waze.com/ul?ll=' + encodeURIComponent(c5(to)) + '&navigate=yes';

/** to one place from where the phone is; Mapy.com shows it on the map with a pin */
export function pointUrl(app: NavApp, g: LatLng): string {
  if (app === 'waze') return wazeUrl(g);
  if (app === 'mapy')
    return `https://mapy.com/fnc/v1/showmap?mapset=traffic&center=${lonLat(g)}&zoom=16&marker=true`;
  return 'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=' + c5(g);
}

/** one part of the route in the chosen app */
export function partUrl(app: NavApp, l: GmLink): string {
  if (app === 'mapy') return mapyUrl(l.leg.a, l.leg.b, l.leg.wp);
  return app === 'waze' ? wazeUrl(l.leg.b) : l.u;
}

/** the whole road in Mapy.com: as many points on the toll-free stretches as fit */
export function mapyWholeUrl(p: Plan, e: Ends): string {
  const n = avList(p).length,
    fixed = n * 2 + (e.via ? 1 : 0) + (p.route.xwp?.length ?? 0);
  const free = n ? Math.max(1, Math.floor((MAPY_MAX - fixed) / n)) : 0;
  return mapyUrl(e.from.g, e.to.g, wholePoints(p, e, free, MAPY_MAX));
}
