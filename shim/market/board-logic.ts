/* Which open loads a driver sees on the board and in what order – plain logic, tested without a browser (tests/unit/board.test.mjs). */
import type { Load } from '../types';
export type AnyLoad = Load & Record<string, any>;

export interface Filters { q: string; date: 'all' | 'today' | 'tomorrow' | 'week'; kmin: number | string; body: string; wmax: string | number; sort: 'near' | 'new' | 'price' | 'pkm' | 'date'; open?: boolean; map?: boolean; back?: boolean }
export interface BoardItem { l: AnyLoad; d: number | null }
type Pt = [number, number];

export const hay = (l: AnyLoad) => [l.from_label, l.to_label, l.company, (l.other || {}).company, (l.other || {}).name, (l.info || {}).cargo].concat(((l.info || {}).stops || []).map((x: any) => x.label)).filter(Boolean).join(' ').toLowerCase();
export const filterCount = (F: Filters) => [F.date !== 'all', +F.kmin > 0, F.body !== 'any', !!F.wmax, F.sort !== 'near'].filter(Boolean).length;
const isoDay = (t: number) => new Date(t - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

/** which open loads the driver sees and in what order: near him (or near where his trip ends, for a return load), his filters, personal offers first */
export function boardItems(board: AnyLoad[], o: { F: Filters; R: number; pos: Pt | null; back: AnyLoad | null; dist: (a: Pt, b: Pt) => number; now?: number }): BoardItem[] {
  const { F, R, pos, back, dist } = o, now = o.now ?? Date.now(), q = F.q.trim().toLowerCase(), td = isoDay(now), tm = isoDay(now + 864e5), wk = isoDay(now + 7 * 864e5), bk = back && F.back ? back : null;
  let L: BoardItem[] = board.map((l) => ({ l, d: bk ? dist([bk.to_lat, bk.to_lng], [l.from_lat, l.from_lng]) : pos ? dist(pos, [l.from_lat, l.from_lng]) : null }))
    .filter((x) => (bk ? x.d != null && x.d <= 150 && (!bk.unload_date || !x.l.load_date || x.l.load_date >= bk.unload_date) : x.l.direct || !R || (x.d != null && x.d <= R)));
  L = L.filter(({ l }) => {
    const i = l.info || {}, pk = l.price && l.km ? l.price / l.km : null;
    if (q && !q.split(/\s+/).every((w) => hay(l).includes(w))) return false;
    if (F.date === 'today' && l.load_date > td) return false; if (F.date === 'tomorrow' && l.load_date !== tm) return false; if (F.date === 'week' && l.load_date > wk) return false;
    if (+F.kmin && (pk == null || pk < +F.kmin)) return false;
    if (F.body !== 'any' && i.body && i.body !== 'any' && i.body !== F.body) return false;
    if (+F.wmax && l.weight && l.weight > +F.wmax) return false;
    return true;
  });
  const by: Record<string, (a: BoardItem, b: BoardItem) => number> = { near: (a, b) => (pos ? (a.d ?? 0) - (b.d ?? 0) : 0), new: (a, b) => String(b.l.created_at).localeCompare(String(a.l.created_at)), price: (a, b) => (b.l.price || 0) - (a.l.price || 0), pkm: (a, b) => (b.l.price || 0) / (b.l.km || 1e9) - (a.l.price || 0) / (a.l.km || 1e9), date: (a, b) => String(a.l.load_date).localeCompare(String(b.l.load_date)) };
  const s = by[F.sort] || (() => 0);
  L.sort((a, b) => (Number(!!b.l.direct) - Number(!!a.l.direct)) || s(a, b));
  if (bk) L.sort((a, b) => (a.d ?? 0) - (b.d ?? 0));
  return L;
}

