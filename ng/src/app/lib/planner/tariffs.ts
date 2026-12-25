/* 🛣 Tariffs of the road planner (vans up to 3.5 t, Fiat Doblò; editable in the settings) – the same numbers as the
   old page. Names and notes are translation keys (pl.*). Boxes are [lat0, lat1, lon0, lon1]. */
export type Box = [number, number, number, number];
export interface Special {
  id: string;
  cc: string;
  /** price; ps: summer price; p27: from 2027 */
  p: number;
  ps?: number;
  p27?: number;
  /** only where the route is on a toll road (some city stretches) */
  tl?: number;
  b: Box;
  /** has a note (pl.spn.<id>) */
  note?: boolean;
}
export interface Region {
  r: number;
  b: Box;
}
export interface ItRegion {
  a: number;
  b: number;
  x: Box;
}
export interface PlRegion {
  full?: number;
  gate?: number;
  km: number;
  x: Box;
  n: string;
}
export interface EsRegion {
  r: number;
  x: Box;
}

/** vignettes: [days, price €] – the shortest option that covers the trip is used */
export const VIG0: Record<string, [number, number][]> = {
  AT: [
    [1, 9.6],
    [10, 12.8],
    [60, 32],
    [365, 106.8],
  ],
  CH: [[400, 43]],
  CZ: [
    [1, 9.45],
    [10, 12.35],
    [30, 19.75],
    [365, 105.8],
  ],
  SK: [
    [1, 8.1],
    [10, 10.8],
    [30, 17.1],
    [365, 90],
  ],
  HU: [
    [1, 15.6],
    [10, 19.4],
    [30, 31.5],
    [365, 173.9],
  ],
  SI: [
    [7, 16],
    [30, 32],
    [365, 117.5],
  ],
  RO: [
    [1, 10.2],
    [10, 13.55],
    [30, 21.55],
    [365, 113.55],
    [60, 33.9],
  ],
  BG: [
    [1, 5.3],
    [7, 10],
    [30, 19.9],
    [365, 64.5],
    [90, 35.9],
  ],
  MD: [
    [7, 4],
    [30, 16],
  ],
};
export const VIG27: Record<string, [number, number][]> = {
  AT: [
    [1, 9.8],
    [10, 13],
    [60, 32.6],
    [365, 108.9],
  ],
};
/** distance tolls, € per km (class 1 / A, approximate) */
export const KM0: Record<string, number> = {
  FR: 0.1,
  IT: 0.075,
  ES: 0.12,
  PT: 0.09,
  HR: 0.071,
  PL: 0.08,
  GR: 0.075,
  RS: 0.045,
  MK: 0.03,
  BA: 0.05,
  NO: 0.1,
  TR: 0.04,
  BY: 0.04,
  DK: 0,
  SI: 0,
  AL: 0,
  IE: 0,
  GB: 0,
  ME: 0,
};
/** special fixed tolls on the route: tunnels, bridges, Streckenmaut */
export const SP0: Special[] = [
  { id: 'a13', cc: 'AT', p: 12.5, b: [47, 47.23, 11.37, 11.53] },
  { id: 'a10', cc: 'AT', p: 15, b: [46.95, 47.32, 13.4, 13.62] },
  { id: 'a9b', cc: 'AT', p: 7, b: [47.55, 47.67, 14.28, 14.4] },
  { id: 'a9g', cc: 'AT', p: 12, b: [47.2, 47.38, 15, 15.22] },
  { id: 'a11', cc: 'AT', p: 9, b: [46.44, 46.57, 13.95, 14.12] },
  { id: 's16', cc: 'AT', p: 13, b: [47.1, 47.16, 10.15, 10.32] },
  { id: 'mb', cc: 'FR', p: 56.4, b: [45.8, 45.93, 6.84, 6.99] },
  { id: 'fr', cc: 'FR', p: 56.4, b: [45.06, 45.17, 6.6, 6.74] },
  { id: 'gsb', cc: 'CH', p: 33, b: [45.82, 45.9, 7.12, 7.22] },
  { id: 'sb', cc: 'DK', p: 36, b: [55.29, 55.37, 10.84, 11.06] },
  { id: 'or', cc: 'DK', p: 62, b: [55.54, 55.66, 12.64, 12.92] },
  { id: 'mil', cc: 'FR', p: 11.3, ps: 13.8, b: [44.06, 44.11, 3, 3.05] },
  { id: 'pn', cc: 'FR', p: 6.1, b: [49.41, 49.45, 0.24, 0.3] },
  { id: 'tc', cc: 'FR', p: 2.9, b: [49.46, 49.49, 0.44, 0.49] },
  { id: 'a355', cc: 'FR', p: 4.7, tl: 1, b: [48.5, 48.69, 7.54, 7.665], note: true },
  { id: 'lfk', cc: 'BE', p: 6.2, b: [51.27, 51.31, 4.27, 4.32] },
  { id: 'kil', cc: 'NL', p: 2.25, b: [51.77, 51.8, 4.66, 4.7] },
  { id: 'hrt', cc: 'DE', p: 2.3, b: [53.88, 53.91, 10.71, 10.76] },
  { id: 'wrn', cc: 'DE', p: 3.49, b: [54.12, 54.15, 12.07, 12.11] },
  { id: 'svn', cc: 'NO', p: 2.5, b: [59.07, 59.11, 11.22, 11.29] },
  { id: 'dtf', cc: 'GB', p: 4.9, b: [51.44, 51.49, 0.24, 0.29] },
  { id: 'm6t', cc: 'GB', p: 20, b: [52.55, 52.75, -2.1, -1.68] },
  { id: 'mrs', cc: 'GB', p: 2.35, b: [53.33, 53.37, -2.76, -2.7] },
  { id: 'hmb', cc: 'GB', p: 1.75, b: [53.7, 53.72, -0.47, -0.43] },
  { id: 'm50', cc: 'IE', p: 3.7, b: [53.36, 53.39, -6.4, -6.36] },
  { id: 'dpt', cc: 'IE', p: 3.5, b: [53.36, 53.4, -6.24, -6.2] },
  { id: 'ie1', cc: 'IE', p: 2.4, b: [53.61, 53.66, -6.3, -6.24] },
  { id: 'ie3', cc: 'IE', p: 1.8, b: [53.5, 53.7, -6.75, -6.4] },
  { id: 'ie4', cc: 'IE', p: 3.7, b: [53.38, 53.46, -7, -6.75] },
  { id: 'ie7', cc: 'IE', p: 2.4, b: [52.85, 53, -7.45, -7.25] },
  { id: 'ie6', cc: 'IE', p: 2.4, b: [53.26, 53.32, -8.45, -8.3] },
  { id: 'ie8', cc: 'IE', p: 2.4, b: [52.07, 52.13, -8.32, -8.24] },
  { id: 'ie25', cc: 'IE', p: 2.4, b: [52.24, 52.3, -7.2, -7.1] },
  { id: 'lmt', cc: 'IE', p: 2.4, b: [52.66, 52.69, -8.72, -8.66] },
  { id: 'uck', cc: 'HR', p: 4.1, ps: 4.5, b: [45.26, 45.32, 14.18, 14.26] },
  { id: 'att', cc: 'GR', p: 2.55, b: [37.95, 38.12, 23.62, 23.98] },
  { id: 'klm', cc: 'AL', p: 5, b: [41.95, 42.12, 19.95, 20.25] },
  { id: 'thk', cc: 'AL', p: 2.6, b: [41.38, 41.46, 19.68, 19.76] },
  { id: 'soz', cc: 'ME', p: 2.5, b: [42.18, 42.26, 19.05, 19.12] },
  { id: 'vlv', cc: 'ES', p: 5.28, p27: 5.54, b: [41.415, 41.47, 2.055, 2.1], note: true },
  { id: 'cdi', cc: 'ES', p: 14.56, p27: 15.24, b: [42.26, 42.32, 1.79, 1.88] },
  { id: 'svc', cc: 'ES', p: 9.76, b: [41.64, 41.7, 1.84, 1.9], note: true },
  { id: 'env', cc: 'AD', p: 7.9, b: [42.52, 42.56, 1.68, 1.75] },
  { id: 'flb', cc: 'AT', p: 13.5, b: [47.08, 47.2, 12.45, 12.56] },
];
/** official sales sites: [url, text] */
export const BUY: Record<string, [string, string]> = {
  AT: ['https://shop.asfinag.at', 'shop.asfinag.at'],
  CH: ['https://www.e-vignette.ch', 'e-vignette.ch'],
  CZ: ['https://edalnice.cz', 'edalnice.cz'],
  SK: ['https://eznamka.sk', 'eznamka.sk'],
  HU: ['https://ematrica.nemzetiutdij.hu', 'ematrica.nemzetiutdij.hu'],
  SI: ['https://evinjeta.dars.si', 'evinjeta.dars.si'],
  RO: ['https://www.erovinieta.ro', 'erovinieta.ro'],
  BG: ['https://web.bgtoll.bg', 'bgtoll.bg'],
  MD: ['https://evinieta.gov.md', 'evinieta.gov.md'],
};
export const SPBUY: Record<string, [string, string]> = {
  dtf: ['https://www.gov.uk/pay-dartford-crossing-charge', 'gov.uk/pay-dartford-crossing-charge'],
  m50: ['https://www.eflow.ie', 'eflow.ie'],
  lfk: ['https://www.liefkenshoektunnel.be', 'liefkenshoektunnel.be'],
  m6t: ['https://www.m6toll.co.uk', 'm6toll.co.uk'],
  a13: ['https://shop.asfinag.at', 'shop.asfinag.at'],
  a10: ['https://shop.asfinag.at', 'shop.asfinag.at'],
  a9b: ['https://shop.asfinag.at', 'shop.asfinag.at'],
  a9g: ['https://shop.asfinag.at', 'shop.asfinag.at'],
  a11: ['https://shop.asfinag.at', 'shop.asfinag.at'],
  s16: ['https://shop.asfinag.at', 'shop.asfinag.at'],
  mb: ['https://www.tunnelmb.net', 'tunnelmb.net'],
  fr: ['https://www.sftrf.fr', 'sftrf.fr'],
  mil: ['https://www.leviaducdemillau.com', 'leviaducdemillau.com'],
  pn: ['http://www.pontsnormandietancarville.fr', 'pontsnormandietancarville.fr'],
  tc: ['http://www.pontsnormandietancarville.fr', 'pontsnormandietancarville.fr'],
  gsb: ['https://www.letunnel.com', 'letunnel.com'],
  sb: ['https://www.storebaelt.dk', 'storebaelt.dk'],
  or: ['https://www.oresundsbron.com', 'oresundsbron.com'],
};
/** French operators, € per km (names: pl.fr.<i>) */
export const FROP: Region[] = [
  { r: 0.17, b: [45.9, 46.25, 5.9, 6.95] },
  { r: 0.2, b: [45.15, 45.6, 6.05, 6.75] },
  { r: 0.11, b: [45, 45.9, 5, 6.3] },
  { r: 0.125, b: [43, 44, 5.4, 7.6] },
  { r: 0.2, b: [43.3, 44.5, -0.6, 0] },
  { r: 0.12, b: [48.8, 49.5, -0.6, 1.9] },
  { r: 0.103, b: [49, 51.2, 1.9, 8.3] },
  { r: 0.103, b: [48.3, 49.6, 5.5, 8.3] },
  { r: 0.115, b: [46.5, 48.8, -2, 2.4] },
  { r: 0.095, b: [45.8, 48.6, 2.4, 7] },
  { r: 0.125, b: [42.3, 45.9, -2, 5.4] },
];
/** Italian operators, € per km class A / B incl. VAT (names: pl.it.<i>, otherwise pl.it.def) */
export const ITOP: ItRegion[] = [
  { a: 0.14, b: 0.143, x: [45.1, 45.56, 7.7, 9.12] },
  { a: 0.13, b: 0.133, x: [41.8, 42.6, 12.6, 14.3] },
  { a: 0.12, b: 0.123, x: [43.75, 44.35, 7.45, 8.5] },
  { a: 0.0759, b: 0.0777, x: [44.6, 47.01, 10.85, 11.65] },
  { a: 0.0893, b: 0.0914, x: [43.7, 44.4, 10.9, 11.45] },
  { a: 0.0893, b: 0.0914, x: [44, 44.6, 8.5, 10] },
];
export const ITDEF = { a: 0.0755, b: 0.0773 };
/** € for one złoty */
export const PLN = 0.235;
/** Polish private motorways (the only ones paid for cars) */
export const PLOP: PlRegion[] = [
  { n: 'A1 Rusocin – Nowa Wieś', full: 29.9, km: 152, x: [52.95, 54.32, 18.35, 19] },
  { n: 'A2 Świecko – Nowy Tomyśl', full: 21, km: 105, x: [52.15, 52.45, 14.5, 16.15] },
  { n: 'A2 Nowy Tomyśl – Konin', full: 120, km: 150, x: [51.95, 52.45, 16.15, 18.3] },
  { n: 'A4 Katowice – Kraków', gate: 18, km: 61, x: [49.95, 50.32, 18.95, 19.95] },
];
/** Spanish autopistas, € per km (names: pl.es.<i>) */
export const ESOP: EsRegion[] = [
  { r: 0.21, x: [42.55, 43.05, -5.9, -5.5] },
  { r: 0.086, x: [42.7, 43.3, -3.05, -2.7] },
  { r: 0.12, x: [42.19, 42.95, -1.95, -1.55] },
  { r: 0, x: [41.6, 42.7, -2.95, -0.85] },
  { r: 0.128, x: [42, 43.55, -8.95, -8.15] },
  { r: 0.28, x: [41.18, 41.31, 1.62, 2] },
  { r: 0.25, x: [41.47, 41.56, 2.02, 2.09] },
  { r: 0, x: [41.56, 41.76, 1.78, 2.06] },
  { r: 0, x: [40.5, 42.9, 0.15, 3.35] },
];
/** French free-flow stretches (no barriers, pay online within 72 h; names: pl.ff.<i>) */
export const FF: { b: Box; u: [string, string] }[] = [
  { b: [48.85, 49.35, -0.45, 2.15], u: ['https://www.sanef.com', 'sanef.com'] },
  { b: [46.3, 46.52, 2.9, 4], u: ['https://www.aliae.com', 'aliae.com'] },
  { b: [49.14, 49.22, 6.42, 6.56], u: ['https://www.sanef.com', 'sanef.com'] },
];
/** where distance tolls are paid: [url, text or translation key] */
export const KMPAY: Record<string, [string, string] | null> = {
  FR: ['https://www.autoroutes.fr', 'autoroutes.fr'],
  PL: ['https://etoll.gov.pl', 'pl.kmpay.PL'],
  PT: ['https://www.portugaltolls.com', 'pl.kmpay.PT'],
  HR: null,
  IT: null,
  ES: null,
};
export { DP_DATE, DP, DPX, NONEU, NOAV, PZC, EUCC, COUNTRIES } from './countries';
