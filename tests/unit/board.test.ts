/* Which loads a driver sees on the board and in what order. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boardItems, filterCount, type AnyLoad, type Filters } from '../../shim/market/board-logic.ts';
type Pt = [number, number];

const km = (a: Pt, b: Pt): number => { const r = Math.PI / 180, x = Math.sin((b[0] - a[0]) * r / 2), y = Math.sin((b[1] - a[1]) * r / 2); return 2 * 6371 * Math.asin(Math.sqrt(x * x + Math.cos(a[0] * r) * Math.cos(b[0] * r) * y * y)); };
const NOW = Date.parse('2026-12-25T10:00:00Z');
const L = (id: string, lat: number, lng: number, k: Partial<AnyLoad> = {}): AnyLoad => Object.assign({ id, status: 'open' as const, from_label: id, to_label: 'X', from_lat: lat, from_lng: lng, to_lat: 0, to_lng: 0, load_date: '2026-12-26', created_at: '2026-12-20', price: 400, km: 400, info: {} }, k);
const F = (k: Partial<Filters> = {}): Filters => Object.assign({ q: '', date: 'all', kmin: 0, body: 'any', wmax: '', sort: 'near' }, k);
const WIEN: Pt = [48.21, 16.37];
const board = [L('Linz', 48.31, 14.29), L('Graz', 47.07, 15.44, { price: 300 }), L('Porto', 41.15, -8.61, { price: 2000, km: 2700 }), L('Bratislava', 48.15, 17.11, { load_date: '2026-12-25', info: { body: 'reefer' }, weight: 1200 })];
const pick = (o: Partial<Parameters<typeof boardItems>[1]>) => boardItems(board, Object.assign({ F: F(), R: 0, pos: WIEN, back: null, dist: km, now: NOW }, o)).map((x) => x.l.id);

test('nearest first; a radius hides the far ones', () => {
  assert.deepEqual(pick({}), ['Bratislava', 'Graz', 'Linz', 'Porto']);
  assert.deepEqual(pick({ R: 200 }), ['Bratislava', 'Graz', 'Linz']);
});
test('a personal offer is always shown and on top, even outside the radius', () => {
  const b = board.concat([L('Milano', 45.46, 9.19, { direct: true })]);
  assert.deepEqual(boardItems(b, { F: F(), R: 200, pos: WIEN, back: null, dist: km, now: NOW }).map((x) => x.l.id)[0], 'Milano');
});
test('filters: search words, date, €/km, body, weight', () => {
  assert.deepEqual(pick({ F: F({ q: 'gra' }) }), ['Graz']);
  assert.deepEqual(pick({ F: F({ date: 'today' }) }), ['Bratislava']);
  assert.deepEqual(pick({ F: F({ kmin: 0.9 }) }), ['Bratislava', 'Linz']);
  assert.deepEqual(pick({ F: F({ body: 'van' }) }), ['Graz', 'Linz', 'Porto']);
  assert.deepEqual(pick({ F: F({ wmax: 1000 }) }), ['Graz', 'Linz', 'Porto']);
  assert.equal(filterCount(F({ date: 'today', kmin: 1 })), 2);
});
test('sorting by price and by €/km', () => {
  assert.deepEqual(pick({ F: F({ sort: 'price' }) }), ['Porto', 'Linz', 'Bratislava', 'Graz']);
  assert.equal(pick({ F: F({ sort: 'pkm' }) })[0], 'Linz');
});
test('return load: starts within 150 km of where the current trip ends, not before it is unloaded', () => {
  const back = L('trip', 0, 0, { to_lat: 48.3, to_lng: 14.3, unload_date: '2026-12-26' });
  const b = board.concat([L('Wels', 48.16, 14.03, { load_date: '2026-12-25' })]);
  assert.deepEqual(boardItems(b, { F: F({ back: true }), R: 0, pos: WIEN, back, dist: km, now: NOW }).map((x) => x.l.id), ['Linz']);
});
