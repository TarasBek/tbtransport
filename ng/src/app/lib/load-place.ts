/* 📍 A place of a load: the town as shown on the board («AT-1100 Wien»), the full address, the point.
   Made from TomTom search answers the same way as the old app (shim/index.js mkPlaces). */
import { type LatLng } from './km';

export interface LoadPlace {
  label: string;
  addr: string;
  p: LatLng;
  /** typed by hand and not found: the point is only the town */
  manual?: boolean;
}
export interface TtHit {
  poi?: { name?: string };
  address?: {
    municipality?: string;
    localName?: string;
    countrySubdivision?: string;
    freeformAddress?: string;
    countryCode?: string;
    countryCodeISO3?: string;
    postalCode?: string;
    municipalitySubdivision?: string;
  };
  position?: { lat: number; lon: number };
}

const ISO3: Record<string, string> = {
  AUT: 'AT',
  DEU: 'DE',
  CHE: 'CH',
  CZE: 'CZ',
  SVK: 'SK',
  HUN: 'HU',
  SVN: 'SI',
  HRV: 'HR',
  ITA: 'IT',
  FRA: 'FR',
  ESP: 'ES',
  PRT: 'PT',
  POL: 'PL',
  ROU: 'RO',
  BGR: 'BG',
  SRB: 'RS',
  GRC: 'GR',
  MKD: 'MK',
  BIH: 'BA',
  MNE: 'ME',
  ALB: 'AL',
  XKX: 'XK',
  KOS: 'XK',
  NLD: 'NL',
  BEL: 'BE',
  LUX: 'LU',
  DNK: 'DK',
  SWE: 'SE',
  NOR: 'NO',
  FIN: 'FI',
  EST: 'EE',
  LVA: 'LV',
  LTU: 'LT',
  UKR: 'UA',
  MDA: 'MD',
  BLR: 'BY',
  RUS: 'RU',
  TUR: 'TR',
  GBR: 'GB',
  IRL: 'IE',
  LIE: 'LI',
  MCO: 'MC',
  AND: 'AD',
  SMR: 'SM',
  VAT: 'VA',
  CYP: 'CY',
  MLT: 'MT',
  ISL: 'IS',
  GEO: 'GE',
  ARM: 'AM',
  AZE: 'AZ',
};
export const cc2 = (c: string): string => (c && c.length === 3 ? (ISO3[c] ?? c.slice(0, 2)) : c);
export const anorm = (s: string): string =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export function placeOf(h: TtHit, q: string): LoadPlace | null {
  if (!h.position) return null;
  const a = h.address ?? {},
    city = a.municipality || a.localName || a.countrySubdivision || a.freeformAddress || q,
    cc = cc2(a.countryCode || a.countryCodeISO3 || ''),
    zip = String(a.postalCode || '')
      .split(',')[0]
      .trim(),
    full = [h.poi?.name, a.freeformAddress, cc].filter(Boolean).join(', ');
  return {
    label: ((cc ? cc + (zip ? '-' : ' ') : '') + (zip ? zip + ' ' : '') + city).slice(0, 120),
    addr: full.slice(0, 200),
    p: [h.position.lat, h.position.lon],
  };
}

/** a town must carry the name that was typed, not just sound like it */
export function sameTown(h: TtHit, typed: string): boolean {
  const n = anorm(typed)
      .replace(/\b[a-z]{0,2}\d[\d ]*\b/g, ' ')
      .trim(),
    a = h.address ?? {};
  return (
    n.length >= 3 &&
    [a.municipality, a.localName, a.municipalitySubdivision].some((c) => !!c && anorm(c) === n)
  );
}

/** the parts of a typed address to look its town up by: the last two, last first */
export const townParts = (q: string): string[] =>
  String(q)
    .split(/\n|,/)
    .map((t) => t.trim())
    .filter((t) => t.length > 2)
    .reverse()
    .slice(0, 2);
