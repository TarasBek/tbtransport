/* Trip log logic: sums, place names, address order, Google Maps links. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { norm, logSum, addrVariants, ttSplit, viaTxt, gmapRoute } from '../../shim/pages/logic/trips.ts';

test('place names compare without accents and special letters', () => {
  assert.equal(norm('Łódź'), 'lodz'); assert.equal(norm('Wiener-Neustadt'), 'wiener neustadt'); assert.equal(norm('Straße'), 'strasse'); assert.equal(norm('São Paulo'), 'sao paulo');
});
test('month sums: km, earned, unpaid', () => {
  assert.deepEqual(logSum([{ km: 236, price: 420, paid: true }, { km: '100', price: '180' }, { price: 50 }]), { n: 3, km: 336, eur: 650, open: 230 });
});
test('an address with the postcode first is also searched the usual way', () => {
  assert.deepEqual(addrVariants('1100 Laaer-Berg-Straße 47, Wien'), ['1100 Laaer-Berg-Straße 47, Wien', 'Laaer-Berg-Straße 47, 1100 Wien']);
  assert.deepEqual(addrVariants('Hauptstraße 5 Linz'), ['Hauptstraße 5 Linz', 'Hauptstraße 5, Linz']);
});
test('city with country code; stops; route link with waypoints', () => {
  assert.deepEqual(ttSplit('Linz, at'), { city: 'Linz', cc: 'AT' });
  assert.equal(viaTxt([{ c: 'Wels, AT' }, { a: 'Ring 1' }, {}]), 'Wels → Ring 1');
  const u = gmapRoute({ from: 'Linz, AT', to: 'München, DE', via: [{ c: 'Passau, DE' }] });
  assert.match(u, /origin=Linz%2C%20AT/); assert.match(u, /destination=M%C3%BCnchen%2C%20DE/); assert.match(u, /waypoints=Passau%2C%20DE/);
});
