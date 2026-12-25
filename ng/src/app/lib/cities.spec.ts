import { parseCities, positionOf, postalQuery, searchCities } from './cities';

const list = parseCities(
  'Wien|AT|anx.87h|Vienna\nLinz|AT|ap3.7fx\nWiener Neustadt|AT|amu.87f\nBerlin|DE|azw.7z9',
);

test('the list is read with positions', () => {
  const wien = list[0];
  expect(wien.n).toBe('Wien');
  expect(wien.g?.[0]).toBeCloseTo(48.21, 1);
  expect(wien.g?.[1]).toBeCloseTo(16.37, 1);
});

test('search: beginning first, also by the other name', () => {
  expect(searchCities(list, 'wie').map((x) => x.n)).toEqual(['Wien', 'Wiener Neustadt']);
  expect(searchCities(list, 'Vienna').map((x) => x.n)).toEqual(['Wien']);
  expect(searchCities(list, 'w')).toEqual([]);
});

test('position of «Town, CC» and postal codes', () => {
  expect(positionOf(list, 'Linz, AT')).not.toBe(null);
  expect(positionOf(list, 'Nowhere, AT')).toBe(null);
  expect(postalQuery('A-1100')).toEqual({ q: '1100', cc: 'AT' });
  expect(postalQuery('80331')).toEqual({ q: '80331', cc: '' });
  expect(postalQuery('Wien')).toBe(null);
});
