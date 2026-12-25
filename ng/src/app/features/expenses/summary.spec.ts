import { toExpense } from './expense.model';
import { summarize } from './summary';
import { monthsOf } from '../../lib/dates';

const rows = [
  toExpense('a', {
    date: '2026-12-20',
    cat: 'Diesel',
    amount: 84.5,
    vat: 20,
    liters: 52.3,
    odo: 1000,
  }),
  toExpense('b', { date: '2026-12-18', cat: 'Parken', amount: 12, vat: 20 }),
  toExpense('c', { date: '2026-11-30', cat: 'Diesel', amount: 60, vat: 20, liters: 40, odo: 1500 }),
];

test('sums, diesel price and consumption', () => {
  const s = summarize(rows);
  expect(s.count).toBe(3);
  expect(s.gross).toBeCloseTo(156.5);
  expect(s.net).toBeCloseTo(156.5 / 1.2);
  expect(s.liters).toBeCloseTo(92.3);
  expect(s.perLiter).toBeCloseTo(144.5 / 92.3);
  expect(s.consumption).toBeCloseTo(8);
  expect(s.byCat[0]).toEqual(['Diesel', 144.5]);
});

test('no litres: no price; months newest first', () => {
  expect(summarize([rows[1]]).perLiter).toBe(null);
  expect(monthsOf(rows)).toEqual(['2026-12', '2026-11']);
});
