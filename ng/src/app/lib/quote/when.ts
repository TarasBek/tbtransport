/* Days and times in a dispatcher's message, and which of them belong to the loading and to the unloading. */
import { fromIso } from '../dates';
import { addDays } from '../status';
import { type Text } from './text';

export interface When {
  /** «2026-12-28» or '' */
  day: string;
  /** «10:00» or '' */
  time: string;
  asap: boolean;
}
interface Hit {
  at: number;
  day?: string;
  time?: string;
  asap?: boolean;
}

const DATE = /(?<![\d.,/])(\d{1,2})([./-])(\d{1,2})(?:\2(20\d{2}|\d{2}))?\.?(?![\d/])/g;
const ISO = /(?<!\d)(20\d{2})-(\d{2})-(\d{2})(?!\d)/g;
const TIME =
  /(?<![\d.,])(?:([01]?\d|2[0-3]) ?(?:[:h]|(?=\.\d{2} ?(?:uhr|h)(?!\p{L}))\.) ?([0-5]\d)(?!\d)|([01]?\d|2[0-3]) ?(?:h|uhr|(am|pm))(?![\p{L}\d]))/giu;
const TODAY =
  /(?<!\p{L})(?:today|heute|hoy|oggi|hoje|aujourd.?hui|dzi[śs](?:iaj)?|сьогодні)(?!\p{L})/giu; // i18n-ok: words dispatchers write
const TOMORROW =
  /(?<!\p{L})(?:tomorrow|tmrw?|morgen|ma[ñn]ana|domani|amanh[ãa]|demain|jutro|завтра)(?!\p{L})/giu; // i18n-ok: words dispatchers write
const ASAP =
  /(?<!\p{L})(?:asap|sofort|immediately|right now|od zaraz|ahora|direct(?:ly)? available)(?!\p{L})/giu;
/** Sunday first, as Date.getDay() */
const DAYS = [
  /^(?:sunday|sonntag|domingo|niedziel)/i,
  /^(?:monday|montag|lunes|poniedzia)/i,
  /^(?:tuesday|dienstag|martes|wtorek)/i,
  /^(?:wednesday|mittwoch|mi[ée]rcoles|[śs]rod)/i,
  /^(?:thursday|donnerstag|jueves|czwartek)/i,
  /^(?:friday|freitag|viernes|pi[ąa]tek)/i,
  /^(?:saturday|samstag|s[áa]bado|sobot)/i,
];
const WORD = /\p{L}{5,}/gu;
const HALF_YEAR = 180;
const NOON = 12;
const pad = (n: number): string => String(n).padStart(2, '0');

function dayMonth(d: number, m: number, y: string | undefined, today: string): string {
  if (m < 1 || m > 12 || d < 1 || d > 31) return '';
  const year = y ? (y.length === 2 ? '20' + y : y) : today.slice(0, 4),
    day = `${year}-${pad(m)}-${pad(d)}`;
  /* «03.01.» written in December is next year */
  return !y && day < addDays(today, -HALF_YEAR) ? `${+year + 1}-${pad(m)}-${pad(d)}` : day;
}
function weekday(word: string, today: string): string {
  const i = DAYS.findIndex((re) => re.test(word));
  return i < 0 ? '' : addDays(today, (i - fromIso(today).getDay() + 7) % 7);
}
function timeOf(m: RegExpExecArray): string {
  if (m[1]) return pad(+m[1]) + ':' + m[2];
  const pm = m[4]?.toLowerCase() === 'pm',
    h = +m[3];
  return pad(pm && h < NOON ? h + NOON : h) + ':00';
}

function hitsOf(t: Text, today: string): Hit[] {
  const real = (m: RegExpExecArray): string =>
    m[2] === '-' && !m[4] ? '' : dayMonth(+m[1], +m[3], m[4], today);
  return [
    ...t.take(ISO).map((m) => ({ at: m.index, day: m[0] })),
    ...t.take(TIME).map((m) => ({ at: m.index, time: timeOf(m) })),
    ...t.take(DATE, (m) => !!real(m)).map((m) => ({ at: m.index, day: real(m) })),
    ...t.take(TODAY).map((m) => ({ at: m.index, day: today })),
    ...t.take(TOMORROW).map((m) => ({ at: m.index, day: addDays(today, 1) })),
    ...t.take(ASAP).map((m) => ({ at: m.index, asap: true })),
    ...t
      .take(WORD, (m) => !!weekday(m[0], today))
      .map((m) => ({ at: m.index, day: weekday(m[0], today) })),
  ].sort((a, b) => a.at - b.at);
}

const merge = (hits: Hit[]): When => ({
  day: hits.find((h) => h.day)?.day ?? '',
  time: hits.find((h) => h.time)?.time ?? '',
  asap: hits.some((h) => h.asap),
});

/** reads (and blanks) all days and times; then, once the places are known, says which are whose */
export function findWhen(
  t: Text,
  today: string,
): (from: number, to: number) => { load: When; unload: When } {
  const hits = hitsOf(t, today);
  return (from, to) => {
    const lf = t.line(from),
      lt = t.line(to),
      ahead = !!hits.length && hits[0].at < from; /* «28.12. 08:00 Wien»: the time stands before */
    const isLoad = (h: Hit): boolean => {
      if (h.asap) return true;
      const l = t.line(h.at);
      if (lf !== lt && l === lf) return true;
      if (lf !== lt && l === lt) return false;
      return ahead ? h.at < from : h.at < to;
    };
    return { load: merge(hits.filter(isLoad)), unload: merge(hits.filter((h) => !isLoad(h))) };
  };
}
