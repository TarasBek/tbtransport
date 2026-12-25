import test from 'node:test';
import assert from 'node:assert/strict';
import { netOfTrip, etaMinutes } from '../../shim/lib/trip.ts';

const c = { diesel: 0.12, toll: 0.05 };
test('net of a trip: price minus diesel (with the empty run) minus average tolls', () => {
  const n = netOfTrip(500, 400, 50, c, null)!;
  assert.equal(n.dk, 50); assert.equal(n.fuel, 54); assert.equal(n.toll, 20); assert.equal(n.net, 426);
});
test('net of a trip uses exact tolls from the route when known', () => {
  assert.equal(netOfTrip(500, 400, 0, c, { toll: 37.5 })!.net, 414.5);
});
test('net of a trip is unknown without price, km or costs; a negative empty run counts as 0', () => {
  assert.equal(netOfTrip(0, 400, 0, c, null), null);
  assert.equal(netOfTrip(500, null, 0, c, null), null);
  assert.equal(netOfTrip(500, 400, 0, null, null), null);
  assert.equal(netOfTrip(500, 400, -5, c, null)!.dk, 0);
});
test('arrival estimate: straight line × 1.25 at 70 km/h', () => {
  assert.equal(etaMinutes(56), 60);
  assert.equal(etaMinutes(0), 0);
});
