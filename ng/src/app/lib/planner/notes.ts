/* 📝 Names and price notes of the paid stretches, through a translator (the texts live in the translation files). */
import { formatEur, formatNum } from '../money';
import { type Item, type Plan } from './model';
import {
  esEst,
  frEst,
  hrRate,
  hrSummer,
  itEst,
  kmRate,
  frMul,
  pickVig,
  plEst,
  ptRate,
  tripDays,
} from './prices';
import { nice } from './frtoll';
import { PLN, SP0 } from './tariffs';

export type Tr = (key: string, params?: Record<string, string | number>) => string;
export interface Fmt {
  t: Tr;
  locale: string;
}

/** 12.34 → «12,3» (km, litres) */
export const n1 = (f: Fmt, v: number) =>
  new Intl.NumberFormat(f.locale, { maximumFractionDigits: 1 }).format(Math.round(v * 10) / 10);

/** «year», «30 days», «1 day» … */
export function vigLabel(f: Fmt, d: number): string {
  if (d === 400) return f.t('pl.vig.year31');
  if (d >= 365) return f.t('pl.vig.year');
  if (d === 60) return f.t('pl.vig.2m');
  if (d === 1) return f.t('pl.vig.1d');
  return f.t('pl.vig.days', { n: d });
}
export const country = (f: Fmt, cc: string) => (cc ? f.t('pl.cn.' + cc) : f.t('pl.route'));

export function itemName(f: Fmt, it: Item): string {
  if (it.kind === 'vig') return f.t('pl.item.vig', { c: country(f, it.cc) });
  if (it.kind === 'km') return f.t('pl.item.km', { c: country(f, it.cc) });
  const id = it.sp?.id ?? '';
  return SP0.some((s) => s.id === id) ? f.t('pl.sp.' + id) : (it.saved ?? it.id);
}

/** a number with at most <dec> decimals, no trailing zeros: 0.090 → «0,09» */
const short = (f: Fmt, v: number, dec: number) =>
  formatNum(v, dec, f.locale)
    .replace(/([.,]\d*?)0+$/, '$1')
    .replace(/[.,]$/, '');
const rate = (f: Fmt, v: number) => short(f, v, 3);
/** «ASPI 120 km, Autobrennero 40 km» – biggest first */
const regions = (f: Fmt, by: Record<string, number>) =>
  Object.keys(by)
    .sort((a, b) => by[b] - by[a])
    .map((k) => f.t('pl.region', { n: f.t(k), km: Math.round(by[k]) }))
    .join(', ');

function frNote(f: Fmt, p: Plan, it: Item): string {
  const e = frEst(p.route, it),
    c = p.cfg.frcls === 2 ? 1 : 0,
    parts: string[] = [];
  if (e.ex.length) {
    const g = e.ex.map(
      (x) =>
        (x.t ? nice(x.f) + ' → ' + nice(x.t) : f.t('pl.fr.gate', { n: nice(x.f) })) +
        ' ' +
        formatEur(x.c[c], f.locale),
    );
    parts.push(f.t('pl.note.frExact', { list: g.join('; ') }));
  }
  if (e.estKm > 3)
    parts.push(f.t(e.ex.length ? 'pl.note.frRest' : 'pl.note.frEst', { list: regions(f, e.by) }));
  return f.t('pl.note.cls', { text: parts.join(' · '), c: p.cfg.frcls || 1 });
}

function kmNote(f: Fmt, p: Plan, it: Item): string {
  const { cfg, route: R } = p;
  if (it.cc === 'FR' && cfg.km['FR'] == null) return frNote(f, p, it);
  if (it.cc === 'IT' && cfg.km['IT'] == null)
    return f.t('pl.note.it', { list: regions(f, itEst(R, it).by), c: cfg.itcls === 2 ? 'B' : 'A' });
  if (it.cc === 'ES') return f.t('pl.note.es', { list: regions(f, esEst(R, it, cfg).by) });
  if (it.cc === 'PT')
    return f.t('pl.note.pt', { r: rate(f, ptRate(cfg)), c: cfg.ptcls === 2 ? 2 : 1 });
  if (it.cc === 'HR')
    return f.t(hrSummer(p.now) ? 'pl.note.hrSummer' : 'pl.note.rate', {
      r: rate(f, hrRate(cfg, p.now)),
    });
  if (it.cc === 'PL' && cfg.km['PL'] == null) {
    const e = plEst(R, it);
    const parts = e.parts.map((x) =>
      f.t('pl.note.plPart', { n: x.n, km: Math.round(x.km), zl: short(f, x.zl, 2) }),
    );
    return f.t('pl.note.pl', {
      text: parts.length ? parts.join(' · ') : f.t('pl.note.plFree'),
      r: short(f, 1 / PLN, 2),
    });
  }
  const r = rate(f, kmRate(cfg, it.cc) * frMul(cfg, it.cc));
  return it.cc === 'FR'
    ? f.t('pl.note.rateCls', { r, c: cfg.frcls || 1 })
    : f.t('pl.note.rate', { r });
}

/** the small grey line under a stretch: how its price was worked out */
export function priceNote(f: Fmt, p: Plan, it: Item): string {
  if (it.kind === 'vig') {
    if (p.cfg.own[it.cc]) return f.t('pl.note.own');
    const v = pickVig(p.cfg, it.cc, tripDays(p), p.now);
    return v ? vigLabel(f, v.days) : '';
  }
  if (it.kind === 'sp') return it.sp?.note ? f.t('pl.spn.' + it.sp.id) : f.t('pl.note.fixed');
  return kmNote(f, p, it);
}

/** «1 h 25 min», «−20 min» */
export function fdur(f: Fmt, min: number): string {
  const m = Math.round(min),
    h = Math.floor(Math.abs(m) / 60),
    r = Math.abs(m) % 60;
  return (m < 0 ? '−' : '') + (h ? f.t('pl.dur.h', { h }) + ' ' : '') + f.t('pl.dur.m', { m: r });
}

const MONEY = new Set(['save', 'a', 'b']);
const MINUTES = new Set(['more', 'am', 'bm']);
/** the note under the summary («⚖️ Auto: picked …»): money and minutes written out */
export function noteText(f: Fmt, n: { k: string; p?: Record<string, string | number> }): string {
  const p: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(n.p ?? {}))
    p[k] =
      typeof v === 'number' && MONEY.has(k)
        ? formatEur(v, f.locale)
        : typeof v === 'number' && MINUTES.has(k)
          ? fdur(f, v)
          : v;
  return f.t(n.k, p);
}

/** «1429 km · 16 h 55 min · tolls 53,05 € · 1 detour» (saved routes list) */
export function sumLine(f: Fmt, p: Plan, t: { tot: number; dKm: number; dMin: number }): string {
  const na = Object.values(p.avoid).filter(Boolean).length;
  const s = f.t('pl.sum', {
    km: Math.round(p.route.km + t.dKm),
    dur: fdur(f, p.route.min + t.dMin),
    eur: formatEur(t.tot, f.locale),
  });
  if (!na) return s;
  return (
    s + ' · ' + f.t(na === 1 ? 'pl.sum.det1' : na < 5 ? 'pl.sum.det2' : 'pl.sum.det5', { n: na })
  );
}
