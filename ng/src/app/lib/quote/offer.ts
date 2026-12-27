/* 💬 A load as dispatchers send it in a chat («BE44 Grace Hollogne at 10h00 to FR93 Tremblay … 180x180x80 // 1100 kg»)
   → from, to, times, weight, sizes, what the van needs. Rules only, no AI: what is not found stays empty. */
import { PZC } from '../planner/countries';
import { cargoOf, type Cargo } from './cargo';
import { Text } from './text';
import { findWhen, type When } from './when';

export interface Spot {
  cc: string;
  /** a whole postal code or only its beginning («93») */
  plz: string;
  town: string;
}
export interface Offer extends Cargo {
  from: Spot | null;
  to: Spot | null;
  load: When;
  unload: When;
  /** more places than two were found */
  more: number;
}
/** the country of a town by its exact name, '' when it is no town */
export type TownCheck = (name: string) => string;

interface Found extends Spot {
  at: number;
}
const LETTER = "\\p{L}[\\p{L}'’.]*";
const NAME = `${LETTER}(?:[ -]{1,2}${LETTER}){0,5}`;
/** «BE44 Grace Hollogne», «ES, 46940 Manises», «A-1100 Wien»: capital country letters, then digits */
const CC_CODE = new RegExp(
  `(?<![\\p{L}\\d])([A-Z]{1,3})[ ,.-]{0,3}(\\d{2}-\\d{3}|\\d{2,5})(?!\\d)[ ,]*(${NAME})?`,
  'gu',
);
/** «80331 München (DE)», «28850 Torrejon, ES» */
const CODE_TOWN = new RegExp(
  `(?<![\\p{L}\\d])(\\d{4,5}) (${NAME})(?:[ ,(]{1,3}([A-Z]{2})(?!\\p{L}))?`,
  'gu',
);
/** «Zaragoza (ES)», «Paris, FR» */
const TOWN_CC = new RegExp(`(?<![\\p{L}\\d])(${NAME})[ ,(-]{1,3}([A-Z]{2})(?![\\p{L}\\d])`, 'gu');
/** words that end the name of a town */
const AFTER_TOWN =
  /(?:^|[ -])(?:at|on|to|by|from|for|with|um|ab|am|nach|bis|asap|today|tomorrow|heute|morgen|load(?:ing)?|unload(?:ing)?|delivery|pick ?up|direct|ready|van|kg)(?![\p{L}]).*$/iu;
const BEFORE_TOWN =
  /^.*(?:^|[ -])(?:from|to|von|nach|loading|unloading|load|unload|delivery|collection|pick ?up|abholung|zustellung|ladestelle|entladestelle|beladung|entladung)[ :]+/iu;
/** a single country letter needs a whole postal code: «A23» is a road */
const WHOLE = 4;
const MIN_TOWN = 3;

const clean = (s: string | undefined): string =>
  (s ?? '')
    .replace(BEFORE_TOWN, '')
    .replace(AFTER_TOWN, '')
    .replace(/[ .,'-]+$/, '')
    .trim();
const country = (s: string): string => PZC[s.toUpperCase()] ?? '';

function coded(t: Text): Found[] {
  const out: Found[] = [];
  for (const m of t.take(CC_CODE, (x) => {
    const cc = country(x[1]);
    return !!cc && (x[1].length > 1 || x[2].length >= WHOLE);
  }))
    out.push({ at: m.index, cc: country(m[1]), plz: m[2], town: clean(m[3]) });
  for (const m of t.take(CODE_TOWN, (x) => clean(x[2]).length >= MIN_TOWN))
    out.push({ at: m.index, cc: country(m[3] ?? ''), plz: m[1], town: clean(m[2]) });
  for (const m of t.take(TOWN_CC, (x) => !!country(x[2]) && clean(x[1]).length >= MIN_TOWN))
    out.push({ at: m.index, cc: country(m[2]), plz: '', town: clean(m[1]) });
  return out;
}
/** «Zaragoza - Paris»: names alone, checked against the list of towns */
function named(t: Text, isTown: TownCheck): Found[] {
  const out: Found[] = [];
  for (const m of t.all(new RegExp(NAME, 'gu'))) {
    const parts = m[0].split(/ - | (?:to|nach|do|a) /);
    let at = m.index;
    for (const p of parts) {
      const town = clean(p),
        cc = town.length > MIN_TOWN && /^\p{Lu}/u.test(town) ? isTown(town) : '';
      if (cc) out.push({ at, cc, plz: '', town });
      at += p.length + 1;
    }
  }
  return out;
}

const same = (a: Spot, b: Spot): boolean => a.cc === b.cc && a.plz === b.plz && a.town === b.town;

export function parseOffer(raw: string, today: string, isTown: TownCheck = () => ''): Offer {
  const t = new Text(raw);
  const cargo = cargoOf(t);
  const when = findWhen(t, today);
  let places = coded(t);
  if (places.length < 2) places = [...places, ...named(t, isTown)];
  places = places
    .sort((a, b) => a.at - b.at)
    .filter((p, i, all) => all.findIndex((q) => same(p, q)) === i);
  const [from, to] = places;
  const { load, unload } = when(from?.at ?? 0, to?.at ?? raw.length);
  const spot = (p?: Found): Spot | null => (p ? { cc: p.cc, plz: p.plz, town: p.town } : null);
  return {
    ...cargo,
    from: spot(from),
    to: spot(to),
    load,
    unload,
    more: Math.max(0, places.length - 2),
  };
}
