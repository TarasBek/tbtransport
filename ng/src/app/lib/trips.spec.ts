/* Trip log logic: sums, place names, address order, Google Maps links. */
import { norm, logSum, addrVariants, ttSplit, viaTxt, gmapRoute } from './trips';

test('place names compare without accents and special letters', () => {
  expect(norm('Łódź')).toBe('lodz');
  expect(norm('Wiener-Neustadt')).toBe('wiener neustadt');
  expect(norm('Straße')).toBe('strasse');
  expect(norm('São Paulo')).toBe('sao paulo');
});
test('month sums: km, earned, unpaid', () => {
  expect(
    logSum([{ km: 236, price: 420, paid: true }, { km: '100', price: '180' }, { price: 50 }]),
  ).toEqual({ n: 3, km: 336, eur: 650, open: 230 });
});
test('an address with the postcode first is also searched the usual way', () => {
  expect(addrVariants('1100 Laaer-Berg-Straße 47, Wien')).toEqual([
    '1100 Laaer-Berg-Straße 47, Wien',
    'Laaer-Berg-Straße 47, 1100 Wien',
  ]);
  expect(addrVariants('Hauptstraße 5 Linz')).toEqual(['Hauptstraße 5 Linz', 'Hauptstraße 5, Linz']);
});
test('city with country code; stops; route link with waypoints', () => {
  expect(ttSplit('Linz, at')).toEqual({ city: 'Linz', cc: 'AT' });
  expect(viaTxt([{ c: 'Wels, AT' }, { a: 'Ring 1' }, {}])).toBe('Wels → Ring 1');
  const u = gmapRoute({ from: 'Linz, AT', to: 'München, DE', via: [{ c: 'Passau, DE' }] });
  expect(u).toMatch(/origin=Linz%2C%20AT/);
  expect(u).toMatch(/destination=M%C3%BCnchen%2C%20DE/);
  expect(u).toMatch(/waypoints=Passau%2C%20DE/);
});
