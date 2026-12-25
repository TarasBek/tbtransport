/* 🏙 The list of towns (www/places.txt, ~60 000 lines «Name|CC|lat.lng|other name»): searching as you type,
   positions for a quick distance, postal-code input. Plain functions (no Angular). */
import { norm } from './trips';
import { type LatLng } from './km';

export interface City {
  n: string;
  c: string;
  a: string;
  g: LatLng | null;
  k: string;
  ka: string;
}

const B36 = 36;
const SCALE = 100;
const SHIFT = 90;
const SUGGEST = 8;

/** one line of places.txt; the position is two base-36 numbers: (lat + 90) × 100 and (lng + 90) × 100 */
function parseLine(l: string): City {
  const p = l.split('|'),
    g = (p[2] ?? '').split('.');
  const pos: LatLng | null =
    g.length === 2
      ? [parseInt(g[0], B36) / SCALE - SHIFT, parseInt(g[1], B36) / SCALE - SHIFT]
      : null;
  return {
    n: p[0],
    c: p[1] ?? '',
    a: p[3] ?? '',
    g: pos,
    k: norm(p[0]),
    ka: p[3] ? norm(p[3]) : '',
  };
}

export const parseCities = (text: string): City[] =>
  text
    .split('\n')
    .filter((l) => l.includes('|'))
    .map(parseLine);

/** towns that start like the text first, then those that contain it; at most 8 */
export function searchCities(list: readonly City[], q: string): City[] {
  const k = norm(q.replace(/,\s*[A-Za-z]{2}$/, ''));
  if (k.length < 2) return [];
  const start: City[] = [],
    inside: City[] = [];
  for (const x of list) {
    if (start.length >= SUGGEST) break;
    if (x.k.startsWith(k) || x.ka.startsWith(k)) start.push(x);
    else if (
      inside.length < SUGGEST &&
      (x.k.includes(' ' + k) || (k.length >= 4 && x.k.indexOf(k) > 0))
    )
      inside.push(x);
  }
  return [...start, ...inside].slice(0, SUGGEST);
}

/** «Linz, AT» → its position from the list (null when unknown) */
export function positionOf(list: readonly City[], label: string): LatLng | null {
  const m = /^(.*?),\s*([A-Za-z]{2})\s*$/.exec(label);
  const k = norm(m ? m[1] : label),
    cc = m ? m[2].toUpperCase() : '';
  const hit =
    list.find((x) => x.g && (x.k === k || x.ka === k) && (!cc || x.c === cc)) ??
    list.find((x) => x.g && (x.k === k || x.ka === k));
  return hit?.g ?? null;
}

/** country letters in front of a postal code («A-1100», «D 80331») */
const PLZ_CC: Record<string, string> = {
  A: 'AT',
  AT: 'AT',
  D: 'DE',
  DE: 'DE',
  CH: 'CH',
  I: 'IT',
  IT: 'IT',
  F: 'FR',
  FR: 'FR',
  PL: 'PL',
  CZ: 'CZ',
  H: 'HU',
  HU: 'HU',
  SK: 'SK',
  SLO: 'SI',
  SI: 'SI',
  HR: 'HR',
  B: 'BE',
  BE: 'BE',
  NL: 'NL',
  L: 'LU',
  LU: 'LU',
  E: 'ES',
  ES: 'ES',
  P: 'PT',
  PT: 'PT',
  DK: 'DK',
  S: 'SE',
  SE: 'SE',
};

/** «1100», «A-1100», «00-950», «110 00» → the code and its country ('' when not given); null when it is not a postal code */
export function postalQuery(v: string): { q: string; cc: string } | null {
  const m = /^(?:([A-Za-z]{1,3})\s?[-–]?\s?)?(\d{2}-\d{3}|\d{3}\s\d{2}|\d{3,6})$/.exec(v.trim());
  if (!m) return null;
  const cc = m[1] ? PLZ_CC[m[1].toUpperCase()] : '';
  return m[1] && !cc ? null : { q: m[2], cc: cc ?? '' };
}
