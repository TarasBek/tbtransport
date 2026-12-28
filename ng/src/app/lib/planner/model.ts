/* 🛣 Shapes of the road planner: a TomTom route and the paid stretches found on it. */
import { type LatLng } from '../km';
import { type Special } from './tariffs';

/** a TomTom section: point indexes, a country code for country sections */
export interface TtSection {
  startPointIndex: number;
  endPointIndex: number;
  countryCodeISO2?: string;
}
/** one route as the TomTom connector returned it (GeoJSON, coordinates [lon, lat]) */
export interface TtFeature {
  geometry: { coordinates: [number, number][] };
  properties: {
    summary: { lengthInMeters: number; travelTimeInSeconds: number };
    sections?: Record<string, TtSection[] | undefined>;
    progress?: { pointIndex: number; travelTimeInSeconds: number }[];
  };
}
/** eco = TomTom's balance of time and fuel */
export type RouteKind = 'fast' | 'short' | 'eco';
export interface TtRouteArgs {
  locations: [number, number][];
  routeType: RouteKind;
  response_detail: 'full';
  sectionType: string[];
  avoid?: string[];
  avoidAreas?: [number, number, number, number][];
  maxAlternatives?: number;
}
/** asks TomTom for routes; every function that needs routes gets this, so tests can fake it */
export type RouteFn = (args: TtRouteArgs) => Promise<TtFeature[]>;

type ItemKind = 'vig' | 'sp' | 'km';
export interface Item {
  id: string;
  kind: ItemKind;
  cc: string;
  a: number;
  b: number;
  km: number;
  /** French free-flow stretch (index in FF), or null */
  ff: number | null;
  sp?: Special;
  /** the name a saved route had (for a stretch the tariffs no longer know) */
  saved?: string;
}
export interface CountrySpan {
  cc: string;
  a: number;
  b: number;
}
/** an exact French toll (APRR/AREA tables): stations and the price for class 1 / 2 */
export interface FrSeg {
  a: number;
  b: number;
  f: string;
  t: string;
  c: [number, number];
}
export interface Route {
  co: LatLng[];
  /** km from the start at each point */
  cum: number[];
  /** seconds from the start at each point */
  t: number[];
  km: number;
  min: number;
  items: Item[];
  countries: CountrySpan[];
  frx: FrSeg[] | null;
  /** extra Google Maps points (kept out of a country) */
  xwp: LatLng[] | null;
  /** countries the route still crosses although the user wanted to avoid them */
  avoidFail?: string[];
  /** the road came from Mapy.com (may not be saved) */
  mapy?: true;
}
/** a detour around one paid stretch */
export interface Detour {
  ok: true;
  v: number;
  i0: number;
  i1: number;
  km: number;
  min: number;
  dKm: number;
  dMin: number;
  pts: LatLng[];
  anch: { g: LatLng; f: number }[];
  toEnd: boolean;
  bIn: LatLng | null;
  bOut: LatLng | null;
}
export type DetState = Detour | { pending: true } | { err: string };
export const isDet = (d: DetState | undefined): d is Detour => !!d && 'ok' in d;

export interface Place {
  label: string;
  /** [lat, lon] */
  g: LatLng;
  cc: string;
}

/** settings kept in the browser (localStorage rp_cfg, shared with the old page) */
export interface PlCfg {
  l100: number;
  diesel: number;
  own: Record<string, boolean>;
  vig: Record<string, number>;
  km: Record<string, number>;
  sp: Record<string, number>;
  frcls?: number;
  itcls?: number;
  ptcls?: number;
  dmode?: string;
  dp?: Record<string, number>;
}
export const DEFAULT_CFG: PlCfg = { l100: 7.0, diesel: 1.6, own: {}, vig: {}, km: {}, sp: {} };

/** what the price functions look at: the route, the avoided stretches, settings and today */
export interface Plan {
  route: Route;
  avoid: Record<string, boolean>;
  det: Record<string, DetState>;
  cfg: PlCfg;
  /** days on the road, as typed */
  days: string;
  now: Date;
}
