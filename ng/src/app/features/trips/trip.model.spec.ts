import {
  blankTrip,
  cmrOf,
  routeText,
  toTrip,
  tripDraftOf,
  tripProblem,
  tripRecord,
} from './trip.model';

test('a stored trip becomes a full one; via points without content are dropped', () => {
  const t = toTrip('t1', {
    date: '2026-12-20',
    from: 'Linz, AT',
    to: 'München, DE',
    km: '236',
    price: 420,
    via: [{ c: 'Wels, AT' }, {}],
  });
  expect(t.km).toBe(236);
  expect(t.via).toEqual([{ c: 'Wels, AT', a: '' }]);
  expect(routeText(t)).toBe('Linz → Wels → München');
});

test('the form checks where and the price, and stores the old fields', () => {
  const d = blankTrip();
  expect(tripProblem(d)).toBe('trips.msg.where');
  const full = {
    ...d,
    from: { c: 'Linz, AT', a: ' Hafenstraße 1 ', g: null },
    to: { c: 'München, DE', a: '', g: null },
  };
  expect(tripProblem(full)).toBe('trips.msg.price');
  const r = tripRecord({ ...full, price: '420,50' }, 230);
  expect(r).toMatchObject({
    from: 'Linz, AT',
    fromA: 'Hafenstraße 1',
    price: 420.5,
    km: 230,
    via: [],
  });
});

test('editing keeps the route; CMR file names', () => {
  const t = toTrip('t1', {
    date: '2026-12-20',
    from: 'Linz, AT',
    to: 'München, DE',
    km: 236.4,
    price: 420,
    cmr: [],
  });
  expect(tripDraftOf(t).km).toBe('236');
  expect(cmrOf(t).name(1, false)).toBe('2026-12-20 Linz → München 1.jpg');
});
