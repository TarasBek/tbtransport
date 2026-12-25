import { calc } from './calc';

test('diesel, €/km, what is left and the verdict against the own rate', () => {
  const r = calc({ km: 300, offer: 350, rate: 1, cons: 7, diesel: 1.6 });
  expect(r.liters).toBe(21);
  expect(r.fuel).toBeCloseTo(33.6);
  expect(r.perKm).toBeCloseTo(1.1667, 3);
  expect(r.left).toBeCloseTo(316.4);
  expect(r).toMatchObject({ byRate: 300, verdict: 'ok', diff: 50 });
  expect(calc({ km: 300, offer: 250, rate: 1, cons: null, diesel: null })).toMatchObject({
    verdict: 'bad',
    liters: null,
    left: null,
  });
});
