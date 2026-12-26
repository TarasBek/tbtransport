import { mapScene } from './eu-map';
import { parseCities } from './cities';
import { effective, toStatus } from './status';
import {
  firmRows,
  isStale,
  offerText,
  progress,
  roadAt,
  upcoming,
  vehicleRows,
  waLink,
} from './status-view';

const towns = parseCities('Wien|AT|anx.87h\nLinz|AT|anc.82u\nSalzburg|AT|ams.7y8');
const trip = (h0: number, h1: number) => ({
  from: 'Wien, AT',
  to: 'Salzburg, AT',
  startDT: new Date(h0),
  endDT: new Date(h1),
});

test('the plan ahead leaves out what is done or over', () => {
  const s = toStatus({
    plan: [
      { kind: 'trip', from: 'A', to: 'B', start: '2026-12-20', end: '2026-12-21' },
      { kind: 'trip', from: 'C', to: 'D', start: '2026-12-30', end: '2026-12-30' },
      { kind: 'free', from: 'E', start: '2026-12-27', end: '', done: true },
    ],
  });
  expect(upcoming(s, '2026-12-26').map((p) => p.from)).toEqual(['C']);
});

test('progress: before, halfway with the town near the van, arrived', () => {
  expect(progress(trip(1000, 2000), 500, null, towns).phase).toBe('before');
  expect(progress(trip(1000, 2000), 3000, null, towns).phase).toBe('done');
  const p = progress(trip(0, 1000), 500, null, towns);
  expect(p.phase).toBe('on');
  expect(p.share).toBe(0.5);
  expect(p.near).toBe('Linz, AT');
  expect(p.kmToGo).toBeGreaterThan(100);
});

test('a point on a saved road', () => {
  const r = {
    p: [
      [0, 0],
      [0, 1],
      [0, 2],
    ] as [number, number][],
    km: 222,
    run: [0, 111, 222],
  };
  expect(roadAt(r, 0.75)).toEqual({ i: 2, pt: [0, 1.5] });
});

test('a status typed by hand two days ago is stale', () => {
  const s = toStatus({ status: 'free', updated: '2026-12-24T08:00:00Z' });
  expect(isStale(effective(s, '2026-12-26'), s, Date.parse('2026-12-26T08:00:00Z'))).toBe(true);
});

test('van and firm rows show only what is filled in', () => {
  const s = toStatus({
    vehicle: { payload: '960', rearW: '123' },
    firm: { name: 'TB', uid: 'ATU1' },
  });
  expect(vehicleRows(s.vehicle)).toEqual([
    { key: 'pub.payload', value: '960 kg' },
    { key: 'pub.rear', value: '123 × – cm' },
  ]);
  expect(firmRows(s.firm).map((r) => r.key)).toEqual(['pub.cName', 'pub.cUid']);
});

test('the WhatsApp offer', () => {
  const o = {
    from: 'Linz, AT',
    to: 'Graz, AT',
    date: '2026-12-28',
    time: '',
    weight: '400',
    size: '',
    price: '250',
    note: '',
    contact: 'XY',
  };
  expect(offerText(o, '')).toBe(
    'Ladungsangebot\nVon: Linz, AT\nNach: Graz, AT\nLadedatum: 28.12.2026\nGewicht: 400 kg\nPreis: 250 €\nKontakt: XY',
  );
  expect(offerText(o, 'Wien → Salzburg').split('\n')[0]).toBe(
    'Zuladungsangebot (unterwegs Wien → Salzburg)',
  );
  expect(waLink('+43 676 1', 'a b')).toBe('https://wa.me/436761?text=a%20b');
});

test('the map: a trip with the van on the line, or a dot where the driver is', () => {
  const free = toStatus({ status: 'free', currentLocation: 'Linz, AT' });
  const dot = mapScene(effective(free, '2026-12-26'), free, towns, 0);
  expect(dot?.here).not.toBeNull();
  expect(dot?.labels[0].text).toBe('Linz');
  const busy = toStatus({
    status: 'busy',
    currentLocation: 'Wien, AT',
    freeCity: 'Salzburg, AT',
    departDate: '2026-12-26',
    freeFrom: '2026-12-26',
  });
  const now = new Date('2026-12-26T12:00:00').getTime();
  const m = mapScene(effective(busy, '2026-12-26'), busy, towns, now);
  expect(m?.road).toBe(false);
  expect(m?.van).not.toBeNull();
  const lost = toStatus({ status: 'free', currentLocation: 'Nowhere' });
  expect(mapScene(effective(lost, '2026-12-26'), lost, towns, 0)).toBeNull();
});
