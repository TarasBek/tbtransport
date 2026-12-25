import { analyticsData, byKey, cabotage, months12, previous, range, sum } from './analytics';

const D = analyticsData(
  [
    {
      id: 't1',
      data: {
        date: '2026-12-10',
        price: 400,
        km: 300,
        client: 'Gamma',
        paid: false,
        from: 'Linz, AT',
        to: 'München, DE',
      },
    },
    {
      id: 't2',
      data: {
        date: '2026-12-20',
        price: 200,
        km: 100,
        client: 'Gamma',
        paid: true,
        from: 'München, DE',
        to: 'Augsburg, DE',
      },
    },
    { id: 't3', data: { date: '2026-11-05', price: 300, km: 250, client: 'XY', paid: true } },
  ],
  [
    { id: 'e1', data: { date: '2026-12-12', cat: 'Diesel', amount: 120, vat: 20, liters: 70 } },
    { id: 'e2', data: { date: '2026-12-13', cat: 'Spesen/Essen', amount: 22, vat: 10 } },
    { id: 'settings', data: { date: '2026-12-01' } },
  ],
);

test('profit of a month: trips minus costs (net when VAT comes back)', () => {
  const r = range('m', 0, '', '', new Date(2026, 11, 25)),
    s = sum(D, r.a, r.b);
  expect(r).toMatchObject({ a: '2026-12-01', b: '2026-12-31' });
  expect(s.earn).toBe(600);
  expect(s.cost).toBeCloseTo(100 + 22);
  expect(s.back).toBeCloseTo(20);
  expect(s.liters).toBe(70);
  expect(previous(r)).toEqual({ a: '2026-11-01', b: '2026-11-30' });
});

test('quarters, years, 12 months, clients', () => {
  expect(range('q', 0, '', '', new Date(2026, 11, 25))).toMatchObject({
    a: '2026-10-01',
    b: '2026-12-31',
    quarter: 4,
  });
  expect(range('y', -1, '', '', new Date(2026, 11, 25))).toMatchObject({
    a: '2025-01-01',
    b: '2025-12-31',
  });
  const m = months12(D, '2026-12-31');
  expect(m).toHaveLength(12);
  expect(m[11]).toMatchObject({ m: 11, earn: 600 });
  expect(
    byKey(
      D.trips,
      (r) => r.client,
      (r) => r.price,
    ),
  ).toEqual([
    ['Gamma', 600, 2],
    ['XY', 300, 1],
  ]);
});

test('cabotage counts trips inside a foreign country in the last 7 days', () => {
  const c = cabotage(D, 'AT', '2026-12-24');
  expect(c.abroad).toBe(true);
  expect(c.list).toEqual([['DE', 1, '2026-12-26']]);
});
