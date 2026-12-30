/* 📒 One trip of the journal as it is stored (Supabase `docs`, ns «fahrtenbuch»), and the form that edits it.
   The record «logists» in the same list keeps the user's list of logists. */
import { type DriveFile } from '../../core/drive';
import { type FilesOf } from '../../core/doc-files';
import { todayIso } from '../../lib/dates';
import { type LatLng } from '../../lib/km';
import { parseNum } from '../../lib/money';
import { short, viaClean, type Via } from '../../lib/trips';

export const NS = 'fahrtenbuch';
export const LOGISTS_ID = 'logists';
export const MAX_VIA = 5;

export interface Trip {
  id: string;
  date: string;
  from: string;
  fromA: string;
  to: string;
  toA: string;
  km: number;
  price: number;
  client: string;
  paid: boolean;
  note: string;
  via: { c: string; a: string }[];
  cmr: DriveFile[];
  created: string;
  /** the number of the invoice this trip is on */
  inv: string;
}
type Raw = Partial<Record<keyof Trip, unknown>>;

export function toTrip(id: string, data: unknown): Trip {
  const x = (data ?? {}) as Raw;
  return {
    id,
    date: String(x.date ?? ''),
    from: String(x.from ?? ''),
    fromA: String(x.fromA ?? ''),
    to: String(x.to ?? ''),
    toA: String(x.toA ?? ''),
    km: Number(x.km) || 0,
    price: Number(x.price) || 0,
    client: String(x.client ?? ''),
    paid: Boolean(x.paid),
    note: String(x.note ?? ''),
    via: viaClean(Array.isArray(x.via) ? (x.via as Via[]) : []),
    cmr: Array.isArray(x.cmr) ? (x.cmr as DriveFile[]) : [],
    created: String(x.created ?? ''),
    inv: String(x.inv ?? ''),
  };
}

export const byNewest = (a: Trip, b: Trip): number =>
  b.date.localeCompare(a.date) || b.id.localeCompare(a.id);

/** a point of the route in the form: town («Linz, AT»), street and, once chosen from a list, its exact position */
export interface Point {
  c: string;
  a: string;
  g: LatLng | null;
}
export interface TripDraft {
  date: string;
  from: Point;
  to: Point;
  via: Point[];
  km: string;
  price: string;
  client: string;
  paid: boolean;
  note: string;
}

const point = (c = '', a = ''): Point => ({ c, a, g: null });
export const blankTrip = (): TripDraft => ({
  date: todayIso(),
  from: point(),
  to: point(),
  via: [],
  km: '',
  price: '',
  client: '',
  paid: false,
  note: '',
});

export function tripDraftOf(x: Trip): TripDraft {
  return {
    date: x.date,
    from: point(x.from, x.fromA),
    to: point(x.to, x.toA),
    via: x.via.map((v) => point(v.c, v.a)),
    km: x.km ? String(Math.round(x.km)) : '',
    price: String(x.price).replace('.', ','),
    client: x.client,
    paid: x.paid,
    note: x.note,
  };
}

/** what is wrong with the form (a translation key), or null */
export function tripProblem(d: TripDraft): string | null {
  if (!d.date || !d.from.c.trim() || !d.to.c.trim()) return 'trips.msg.where';
  return parseNum(d.price) === null ? 'trips.msg.price' : null;
}

/** the form → the record (same fields as the old app); `kmGuess`: straight-line estimate when TomTom gave nothing */
export function tripRecord(d: TripDraft, kmGuess = 0): Record<string, unknown> {
  return {
    date: d.date,
    from: d.from.c,
    fromA: d.from.a.trim(),
    to: d.to.c,
    toA: d.to.a.trim(),
    km: parseNum(d.km) ?? kmGuess,
    price: parseNum(d.price),
    client: d.client.trim(),
    paid: d.paid,
    note: d.note,
    via: viaClean(d.via),
  };
}

/** «Linz → Wels → München» */
export const routeText = (x: {
  from: string;
  to: string;
  via: { c: string; a: string }[];
}): string =>
  [short(x.from), ...x.via.map((v) => (v.c ? short(v.c) : v.a)), short(x.to)].join(' → ');

const MAX_NAME = 80;
/** where the CMR scans of a trip live (Drive folder «CMR», list «cmr» in the record) */
export const cmrOf = (x: Trip): FilesOf => ({
  ns: NS,
  id: x.id,
  key: 'cmr',
  kind: 'cmr',
  name: (n, pdf) =>
    [
      x.date,
      (short(x.from) + ' → ' + short(x.to)).replace(/[\\/:*?"<>|]+/g, ' ').slice(0, MAX_NAME),
      n,
    ].join(' ') + (pdf ? '.pdf' : '.jpg'),
});
