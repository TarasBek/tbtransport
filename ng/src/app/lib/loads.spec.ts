import {
  boardItems,
  driverCosts,
  filterCount,
  ldm,
  NO_FILTERS,
  orderNo,
  trustParts,
} from './loads';
import { type Load } from './loads.model';
import { distanceKm } from './km';

const L = (o: Partial<Load>): Load => ({
  id: 'abcd-1',
  status: 'open',
  from_label: 'Wien',
  to_label: 'Graz',
  from_lat: 48.2,
  from_lng: 16.37,
  to_lat: 47.07,
  to_lng: 15.44,
  load_date: '2026-12-28',
  created_at: '2026-12-20T10:00:00Z',
  ...o,
});
const NOW = Date.parse('2026-12-25T12:00:00Z');

test('board: within the radius, personal offers first, then the nearest', () => {
  const board = [
    L({ id: 'far', from_lat: 52.5, from_lng: 13.4 }),
    L({ id: 'near', from_lat: 48.1, from_lng: 16.3 }),
    L({ id: 'me', from_lat: 52.5, from_lng: 13.4, direct: true }),
    L({ id: 'mid', from_lat: 47.8, from_lng: 16.2 }),
  ];
  const r = boardItems(board, {
    F: NO_FILTERS,
    R: 100,
    pos: [48.2, 16.37],
    back: null,
    dist: distanceKm,
    now: NOW,
  });
  expect(r.map((x) => x.l.id)).toEqual(['me', 'near', 'mid']);
});

test('board: words, €/km and weight filters', () => {
  const board = [
    L({ id: 'a', info: { cargo: 'Papier' }, price: 300, km: 200, weight: 800 }),
    L({ id: 'b', price: 150, km: 200, weight: 500 }),
    L({ id: 'c', price: 400, km: 200, weight: 1200 }),
  ];
  const run = (F: Partial<typeof NO_FILTERS>): string[] =>
    boardItems(board, {
      F: { ...NO_FILTERS, ...F },
      R: 0,
      pos: null,
      back: null,
      dist: distanceKm,
      now: NOW,
    }).map((x) => x.l.id);
  expect(run({ q: 'papier wien' })).toEqual(['a']);
  expect(run({ kmin: 1 })).toEqual(['a', 'c']);
  expect(run({ wmax: 1000, sort: 'price' })).toEqual(['a', 'b']);
  expect(filterCount({ ...NO_FILTERS, kmin: 1, sort: 'price' })).toBe(2);
});

test('board: a return load starts near where my trip ends, not earlier', () => {
  const back = L({ id: 'mine', to_lat: 47.07, to_lng: 15.44, unload_date: '2026-12-28' });
  const board = [
    L({ id: 'graz', from_lat: 47.1, from_lng: 15.4, load_date: '2026-12-29' }),
    L({ id: 'early', from_lat: 47.1, from_lng: 15.4, load_date: '2026-12-27' }),
  ];
  const r = boardItems(board, {
    F: { ...NO_FILTERS, back: true },
    R: 0,
    pos: null,
    back,
    dist: distanceKm,
    now: NOW,
  });
  expect(r.map((x) => x.l.id)).toEqual(['graz']);
});

test('loading metres, order number, trust', () => {
  expect(ldm({ qty: 4, l: 120, w: 80 })).toBe(1.6);
  expect(orderNo({ id: 'abcd-1', created_at: '2026-12-20T10:00:00Z' })).toBe('TB-261220-ABCD');
  expect(
    trustParts({ done: 6, verified: true, pay: { n: 3, ontime: 3 } }).map((x) => x[0]),
  ).toEqual([
    'loads.trust.reliable',
    'loads.trust.verified',
    'loads.trust.done',
    'loads.trust.payOk',
  ]);
});

test('costs: own diesel when there is enough data, otherwise an average van', () => {
  expect(driverCosts([], [], NOW)).toEqual({ cons: 8.5, lp: 1.55, tollKm: 0.03, own: false });
  const c = driverCosts(
    [{ date: '2026-12-01', km: 1000 }],
    [{ date: '2026-12-02', cat: 'Diesel', amount: 120, vat: 20, liters: 70 }],
    NOW,
  );
  expect(c.own).toBe(true);
  expect(c.cons).toBeCloseTo(7, 6);
  expect(c.lp).toBeCloseTo(1.4286, 3);
});
