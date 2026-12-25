import { parseNum, formatEur, formatEur0 } from './money';
import { isoDate, monthOf, dmy } from './dates';
import { distanceKm, consumption } from './km';

test('numbers are read with a comma or a dot', () => {
  expect(parseNum('84,50')).toBe(84.5);
  expect(parseNum('84.5')).toBe(84.5);
  expect(parseNum('')).toBe(null);
  expect(parseNum(null)).toBe(null);
});
test("euros are written the user's way", () => {
  expect(formatEur(84.5, 'de-AT')).toBe('84,50 €');
  expect(formatEur0(1234.6, 'de-AT')).toMatch(
    /^1\D?235 €$/,
  ); /* the thousands mark depends on the phone */
});
test('dates', () => {
  expect(isoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  expect(monthOf('2026-12-25')).toBe('2026-12');
  expect(dmy('2026-12-25')).toBe('25.12.2026');
});
test('distance and consumption', () => {
  expect(Math.round(distanceKm([48.21, 16.37], [48.31, 14.29]))).toBe(154);
  expect(
    consumption([
      { odo: 1000, liters: 40 },
      { odo: 1500, liters: 35 },
    ]),
  ).toBeCloseTo(7);
  expect(consumption([{ odo: 1000, liters: 40 }])).toBe(null);
});
