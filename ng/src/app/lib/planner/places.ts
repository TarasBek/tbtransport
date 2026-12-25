/* 📍 Places for the planner: TomTom search hits → from / to, and the postal-code-only search («A-1100»). */
import { EUCC, PZC } from './countries';
import { type Place } from './model';

/** a TomTom search hit (classic Search API) */
export interface TtHit {
  type?: string;
  position?: { lat: number; lon: number };
  address?: {
    freeformAddress?: string;
    municipality?: string;
    municipalitySubdivision?: string;
    countryCode?: string;
    postalCode?: string;
  };
  poi?: { name?: string } | null;
}
export interface PlaceHit {
  place: Place;
  /** postal code (and district) for a postal-code search */
  pz?: string;
}

/** «1100», «A-1100», «D 80331», «00-950», «110 00» → the code and the country, null otherwise */
export function plzQ(v: string): { q: string; cc: string } | null {
  const m = /^(?:([A-Za-z]{1,3})\s?[-–]?\s?)?(\d{2}-\d{3}|\d{3}\s\d{2}|\d{3,6})$/.exec(
    String(v || '').trim(),
  );
  if (!m) return null;
  const cc = m[1] ? PZC[m[1].toUpperCase()] : '';
  if (m[1] && !cc) return null;
  return { q: m[2], cc: cc ?? '' };
}

export function hitLabel(h: TtHit): string {
  const a = h.address ?? {},
    cc = a.countryCode ? ', ' + a.countryCode : '';
  if (h.poi?.name) return h.poi.name + ', ' + (a.freeformAddress ?? '');
  if (h.type === 'Geography') return (a.municipality ?? a.freeformAddress ?? '') + cc;
  return (a.freeformAddress ?? '') + cc;
}
export function placeOfHit(h: TtHit): Place | null {
  if (!h.position) return null;
  return {
    label: hitLabel(h),
    g: [h.position.lat, h.position.lon],
    cc: h.address?.countryCode ?? '',
  };
}

/** a postal-code search: European towns whose code starts with the digits, each town once (≤ 10) */
export function postalHits(hits: TtHit[], code: string): PlaceHit[] {
  const want = code.replace(/\D/g, ''),
    seen = new Set<string>(),
    out: PlaceHit[] = [];
  for (const h of hits) {
    const a = h.address ?? {},
      pc = String(a.postalCode ?? '')
        .split(',')[0]
        .trim();
    if (
      !h.position ||
      !a.municipality ||
      !EUCC.has(a.countryCode ?? '') ||
      !pc ||
      !pc.replace(/\D/g, '').startsWith(want)
    )
      continue;
    const k = a.municipality + '|' + a.countryCode + '|' + pc;
    if (seen.has(k)) continue;
    seen.add(k);
    const sub =
      a.municipalitySubdivision && a.municipalitySubdivision !== a.municipality
        ? ' · ' + a.municipalitySubdivision
        : '';
    const place = placeOfHit({ ...h, type: 'Geography', poi: null });
    if (place) out.push({ place, pz: pc + sub });
  }
  return out.slice(0, 10);
}
