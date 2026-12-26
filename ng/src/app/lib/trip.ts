/* 🚐 Money and time of one trip for the driver: what is left after diesel and tolls, roughly when the van arrives.
   Plain functions (no UI), tested in ng/src/app/lib/trip.spec.ts. */

export interface Costs {
  diesel: number;
  toll: number;
} /* € per km */
export interface TollInfo {
  toll: number;
  /** toll-road km by country, vignette countries (the real route) */
  by?: Record<string, number>;
  tollKm?: number;
  vig?: string[];
}
export interface Net {
  p: number;
  dk: number;
  fuel: number;
  toll: number;
  t: TollInfo | null;
  net: number;
}

/**
 * price minus diesel (the trip plus the empty run to the loading place) minus tolls
 * (exact ones from the real route when known, otherwise the driver's average per km); null when something is missing
 */
export function netOfTrip(
  price: number,
  km: number | null | undefined,
  emptyKm: number | null | undefined,
  c: Costs | null,
  toll: TollInfo | null,
): Net | null {
  if (!price || !km || !c) return null;
  const dk = Math.max(0, Math.round(emptyKm || 0)),
    fuel = (km + dk) * c.diesel,
    tl = toll ? toll.toll : km * c.toll;
  return { p: price, dk, fuel, toll: tl, t: toll, net: price - fuel - tl };
}

/** road distance is about a quarter longer than the straight line */
export const ROAD_FACTOR = 1.25;
/** average speed of a van on a long trip, km/h */
export const VAN_KMH = 70;
/** minutes to a place `straightKm` away (straight line) – a quick estimate without a route request */
export const etaMinutes = (straightKm: number): number =>
  Math.round(((straightKm * ROAD_FACTOR) / VAN_KMH) * 60);
