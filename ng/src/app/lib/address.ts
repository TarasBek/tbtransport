/* 🏠 A TomTom address as one line: «Laaer-Berg-Straße 47, 1100 Wien, AT». Plain function (no Angular). */

export interface TtAddress {
  streetName?: string;
  streetNumber?: string;
  postalCode?: string;
  municipality?: string;
  countryCode?: string;
  freeformAddress?: string;
}

export function addressLine(a: TtAddress | null | undefined): string {
  if (!a) return '';
  const street = a.streetName ? a.streetName + (a.streetNumber ? ' ' + a.streetNumber : '') : '';
  const town = [a.postalCode, a.municipality].filter(Boolean).join(' ');
  const line = [street, town].filter(Boolean).join(', ');
  return (line || a.freeformAddress || '') + (a.countryCode ? ', ' + a.countryCode : '');
}

/** a point rounded to about a metre, as stored with an expense */
export const roundPos = (p: [number, number]): [number, number] => [
  Math.round(p[0] * 1e5) / 1e5,
  Math.round(p[1] * 1e5) / 1e5,
];
