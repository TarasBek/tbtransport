/* 📏 Distances. Plain functions (no Angular). */

export type LatLng = [number, number];
/** where a map starts when nothing better is known */
export const VIENNA: LatLng = [48.2082, 16.3738];
const EARTH_DIAMETER_KM = 12742;

/** straight-line distance between two points, km */
export function distanceKm(a: LatLng, b: LatLng): number {
  const r = Math.PI / 180,
    dLat = (b[0] - a[0]) * r,
    dLng = (b[1] - a[1]) * r;
  const x =
    Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2;
  return EARTH_DIAMETER_KM * Math.asin(Math.sqrt(x));
}

/** litres per 100 km from fuel stops ordered by odometer: the first stop only starts the count */
export function consumption(stops: { odo: number; liters: number }[]): number | null {
  const s = stops.filter((x) => x.odo && x.liters).sort((a, b) => a.odo - b.odo);
  if (s.length < 2) return null;
  const km = s[s.length - 1].odo - s[0].odo;
  const liters = s.slice(1).reduce((sum, x) => sum + x.liters, 0);
  return km > 0 ? (liters / km) * 100 : null;
}
