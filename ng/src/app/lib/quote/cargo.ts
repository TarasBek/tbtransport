/* Weight, sizes, pallets, price and the kind of van in a dispatcher's message. */
import { type Text } from './text';

/** centimetres; h = 0 when not given */
export interface Piece {
  n: number;
  l: number;
  w: number;
  h: number;
}
type Need = 'curtain' | 'tail' | 'adr' | 'cool' | 'two' | 'big';
export interface Cargo {
  /** kg, 0 = not given */
  kg: number;
  pieces: Piece[];
  /** euro pallets without sizes */
  pallets: number;
  needs: Need[];
  /** how many vans they look for */
  vans: number;
  /** € they offer, 0 = not given */
  offered: number;
}

const NUM = '\\d+(?:[.,]\\d+)?';
const CHAIN = new RegExp(
  `(?<![\\d.,])${NUM}(?:\\s*[x×*]\\s*${NUM}){1,3}\\s*(?:(cm|mm|m)(?!\\p{L}))?`,
  'giu',
);
const SLASHED = /(?<![\d./])(\d{2,3})\/(\d{2,3})\/(\d{2,3})(?![\d/])/g;
const COUNT =
  /(\d{1,2})\s*(?:x\s*)?(?:euro ?)?(?:pal\p{L}*|plts?|pll|epal|ep|colli|coli|packages?|pcs|pieces?|pz|box(?:es)?|crates?|stk|st[üu]ck|kisten?)[^\d\n]{0,14}$/iu;
const PALLETS =
  /(?<![\d.,x])(\d{1,2})\s*(?:x\s*)?(?:euro? ?-?)?(?:pal(?:let\p{L}*|ety?|et)?|plts?|epal|ep)(?!\p{L})/giu;
const WEIGHT =
  /(?<![\d.,])(?:(\d{1,2})\s*[x×*]\s*)?(\d{1,3}(?:[ .]\d{3})+(?=\s*kg)|\d+(?:[.,]\d+)?)\s*(kgs?|kilos?|tn?|tons?|tonnes?)(?![\p{L}\d])(?!\s*(?:van|truck|lkw|bus|sprinter|vehicle|solo))/giu;
const PRICE =
  /(?<![\d.,])(?:€\s*(\d{2,5})|(\d{2,5})(?:[.,]\d{2})?\s*(?:€|eur(?:o|os)?(?!\p{L})))/giu;
const VANS =
  /(?<![\d.,])(\d)\s*(?:x\s*)?(?:c\/s\s*|curtain\p{L}*\s*|tilt\s*|box\s*|caddy\s*|small\s*)?(?:vans?|bus(?:se|es)?|caddys?|sprinters?)(?!\p{L})/iu;
const NEEDS: [Need, RegExp][] = [
  [
    'curtain',
    /(?<!\p{L})(?:c\/s|curtain\p{L}*|tautliner|tilt|plane|planen\p{L}*|b[âa]ch[ée]e?|lona|plandek\p{L}*|firan\p{L}*|штор\p{L}*)(?!\p{L})/iu, // i18n-ok: a word dispatchers write
  ],
  ['tail', /tail ?-?lift|hebeb[üu]hne|(?<!\p{L})lbw(?!\p{L})|hayon|trampilla|wind[aąy](?!\p{L})/iu],
  ['adr', /(?<!(?:no|non|not|ohne|kein|bez|sin|sans)[ -]?)(?<!\p{L})adr(?!\p{L})/iu],
  ['cool', /frigo|reefer|refriger|thermo|k[üu]hl|ch[łl]odni|(?<!\p{L})temp\p{L}*[ .:]*[+-]?\d/iu],
  ['two', /(?:2|two|double|team)[ -]?(?:drivers?|man|men|crew)|2 fahrer|2 kierowc/iu],
  ['big', /sprinter|(?<!\d)3[.,]5 ?t(?!\p{L})|(?<!\d)(?:7[.,]5|12|24) ?t(?:on)?(?!\p{L})/iu],
];

const num = (s: string): number => parseFloat(s.replace(',', '.'));
const M = 100;
/** a side shorter than this (cm) is a number of pieces */
const MIN_SIDE = 25;
const MAX_COUNT = 40;
/** longer than any load in cm: the sizes are in mm */
const MM_FROM = 1000;

function toCm(v: number[], unit: string, decimals: boolean): number[] {
  if (unit === 'mm' || (!unit && Math.max(...v) >= MM_FROM)) return v.map((x) => x / 10);
  if (unit === 'm' || (!unit && decimals && Math.max(...v) < 14)) return v.map((x) => x * M);
  return v;
}

/** «2x 120x80x100 cm», «1,20 x 0,80 x 1,00 m», «180x180x80» */
function pieceOf(text: string, unit: string): Piece | null {
  const raw = (text.match(new RegExp(NUM, 'g')) ?? []).map(num);
  const whole = Number.isInteger(raw[0]);
  let n = 1,
    v = raw;
  if (raw.length === 4) [n, v] = [raw[0], raw.slice(1)];
  else if (raw.length === 3 && whole && raw[0] < MIN_SIDE && raw[1] >= MIN_SIDE)
    [n, v] = [raw[0], raw.slice(1)];
  const cm = toCm(v, unit.toLowerCase(), /\d[.,]\d/.test(text)).map(Math.round);
  if (cm.length < 2 || cm.some((x) => x < 5) || Math.min(cm[0], cm[1]) < 10) return null;
  return n >= 1 && n <= MAX_COUNT ? { n, l: cm[0], w: cm[1], h: cm[2] ?? 0 } : null;
}

function piecesOf(t: Text): Piece[] {
  const out: Piece[] = [];
  const add = (m: RegExpExecArray, p: Piece): void => {
    const c = COUNT.exec(t.before(m.index, 30));
    out.push(p.n === 1 && c ? { ...p, n: +c[1] || 1 } : p);
  };
  for (const m of t.all(CHAIN)) {
    const p = pieceOf(m[0], m[1] ?? '');
    if (p) add(m, p);
  }
  for (const m of t.all(SLASHED)) {
    const v = [+m[1], +m[2], +m[3]];
    if (Math.min(...v) >= 40) add(m, { n: 1, l: v[0], w: v[1], h: v[2] });
  }
  t.take(CHAIN, (m) => !!pieceOf(m[0], m[1] ?? ''));
  t.take(SLASHED, (m) => Math.min(+m[1], +m[2], +m[3]) >= 40);
  return out;
}

function weightOf(t: Text): number {
  const kg = t
    .take(WEIGHT)
    .map((m) => (/^k/i.test(m[3]) ? num(m[2].replace(/[ .](?=\d{3})/g, '')) : num(m[2]) * 1000))
    .map((v) => Math.round(v));
  const each = t.has(/(?<!\p{L})(?:each|je|per piece|cada uno|ka[żz]d[ya])(?!\p{L})/iu);
  return each ? 0 : Math.max(0, ...kg);
}

export function cargoOf(t: Text): Cargo {
  const needs = NEEDS.filter(([, re]) => t.has(re)).map(([k]) => k);
  const vans = t.all(new RegExp(VANS.source, 'giu')).map((m) => +m[1]);
  t.take(/(?<!\d)(?:3[.,]5|7[.,]5|12|24) ?t(?!\p{L})/giu, (m) => /3|7/.test(m[0][0]));
  const pieces = piecesOf(t);
  const many = t.all(WEIGHT).find((m) => m[1]);
  const kg = many ? +many[1] * num(many[2]) * (/^k/i.test(many[3]) ? 1 : 1000) : weightOf(t);
  if (many) t.take(WEIGHT);
  const offered = Math.max(0, ...t.take(PRICE).map((m) => +(m[1] ?? m[2])));
  const pallets = pieces.length ? 0 : Math.max(0, ...t.take(PALLETS).map((m) => +m[1]));
  return { kg, pieces, pallets, needs, vans: Math.max(1, ...vans), offered };
}
