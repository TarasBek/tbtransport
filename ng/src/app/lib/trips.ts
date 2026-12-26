/* 📒 Trip log: sums, place names, address variants for the search, Google Maps links – plain logic, tested in ng/src/app/lib/trips.spec.ts. */

export interface Trip {
  km?: number | string;
  price?: number | string;
  paid?: boolean;
  from?: string;
  fromA?: string;
  to?: string;
  toA?: string;
  via?: Via[];
}
export interface Via {
  c?: string;
  a?: string;
}

/** «Wiener Neustadt» = «wiener neustadt», «Łódź» = «lodz», «Straße» = «strasse»: for comparing and searching place names */
export const norm = (s: string): string =>
  String(s)
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/[łŁ]/g, 'l')
    .replace(/ø/g, 'o')
    .replace(/æ/g, 'ae')
    .replace(/đ/g, 'd')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[-'’.]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** trips of a period: how many, km, earned, still unpaid */
export function logSum(rows: Trip[]): { n: number; km: number; eur: number; open: number } {
  let km = 0,
    eur = 0,
    open = 0;
  rows.forEach((x) => {
    km += +(x.km || 0) || 0;
    eur += +(x.price || 0) || 0;
    if (!x.paid) open += +(x.price || 0) || 0;
  });
  return { n: rows.length, km, eur, open };
}

/** a street address written in another order: «1100 Laaer-Berg-Straße 47, Wien» → also «Laaer-Berg-Straße 47, 1100 Wien» */
export function addrVariants(q: string): string[] {
  q = String(q).trim().replace(/\s+/g, ' ');
  const v = [q];
  const m = q.match(
    /^(?:[A-Za-z]{1,3}[-\s]?)?(\d{4,5})\s+(.+?\s\d+[a-zA-Z]?(?:\/\d+)*)\s*,?\s+(.+)$/,
  );
  if (m) v.push(m[2] + ', ' + m[1] + ' ' + m[3]);
  const m2 = q.match(
    /^(.+?\s\d+[a-zA-Z]?(?:\/\d+)*)(?:\s*,\s*|\s+)(?:(?:[A-Za-z]{1,3}[-\s]?)?(\d{4,5})(?:\s*,\s*|\s+))?([^\d,]{2,})$/,
  );
  if (m2 && !m) v.push(m2[1] + ', ' + (m2[2] ? m2[2] + ' ' : '') + m2[3]);
  return v.filter((x, i) => v.indexOf(x) === i);
}

/** «Linz, AT» → { city: 'Linz', cc: 'AT' } */
export const ttSplit = (c: string) => {
  const m = String(c || '').match(/^(.*?),\s*([A-Za-z]{2})\s*$/);
  return m
    ? { city: m[1].trim(), cc: m[2].toUpperCase() }
    : { city: String(c || '').trim(), cc: '' };
};
export const short = (s: string): string => String(s || '').replace(/,\s*[A-Z]{2}$/, '');

/** intermediate points (e.g. the empty run to the loading place), without empty ones */
export const viaClean = (v?: Via[]): { c: string; a: string }[] =>
  (v || [])
    .map((p) => ({ c: String(p.c || '').trim(), a: String(p.a || '').trim() }))
    .filter((p) => p.c || p.a);
export const viaTxt = (v?: Via[]): string =>
  viaClean(v)
    .map((p) => (p.c ? short(p.c) : p.a))
    .join(' → ');

/** @public – also used by the old app (shim/pages/fahrtenbuch.js) */
export const gmapQ = (c?: string, a?: string): string =>
  [String(a || '').trim(), String(c || '').trim()].filter(Boolean).join(', ');
export const gmapPlace = (c?: string, a?: string): string =>
  'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(gmapQ(c, a));
export function gmapRoute(x: Trip): string {
  const w = viaClean(x.via).map((v) => gmapQ(v.c, v.a));
  return (
    'https://www.google.com/maps/dir/?api=1&origin=' +
    encodeURIComponent(gmapQ(x.from, x.fromA)) +
    '&destination=' +
    encodeURIComponent(gmapQ(x.to, x.toA)) +
    (w.length ? '&waypoints=' + encodeURIComponent(w.join('|')) : '') +
    '&travelmode=driving'
  );
}
