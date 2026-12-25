import { netOfTrip, etaMinutes } from './trip';

const c = { diesel: 0.12, toll: 0.05 };
test('net of a trip: price minus diesel (with the empty run) minus average tolls', () => {
  expect(netOfTrip(500, 400, 50, c, null)).toMatchObject({ dk: 50, fuel: 54, toll: 20, net: 426 });
});
test('net of a trip uses exact tolls from the route when known', () => {
  expect(netOfTrip(500, 400, 0, c, { toll: 37.5 })?.net).toBe(414.5);
});
test('net of a trip is unknown without price, km or costs; a negative empty run counts as 0', () => {
  expect(netOfTrip(0, 400, 0, c, null)).toBe(null);
  expect(netOfTrip(500, null, 0, c, null)).toBe(null);
  expect(netOfTrip(500, 400, 0, null, null)).toBe(null);
  expect(netOfTrip(500, 400, -5, c, null)?.dk).toBe(0);
});
test('arrival estimate: straight line × 1.25 at 70 km/h', () => {
  expect(etaMinutes(56)).toBe(60);
  expect(etaMinutes(0)).toBe(0);
});
