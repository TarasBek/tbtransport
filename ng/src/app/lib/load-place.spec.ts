import { cc2, placeOf, sameTown, townParts } from './load-place';

test('a TomTom hit as a load place', () => {
  const p = placeOf(
    {
      address: {
        municipality: 'Wien',
        countryCodeISO3: 'AUT',
        postalCode: '1100',
        freeformAddress: 'Laaer-Berg-Straße 47, 1100 Wien',
      },
      position: { lat: 48.17, lon: 16.39 },
    },
    'laaer',
  );
  expect(p).toEqual({
    label: 'AT-1100 Wien',
    addr: 'Laaer-Berg-Straße 47, 1100 Wien, AT',
    p: [48.17, 16.39],
  });
  expect(placeOf({}, 'x')).toBeNull();
  expect(cc2('DEU')).toBe('DE');
});

test('the town of a typed address', () => {
  expect(townParts('Lagerhalle 3, Industriestr. 5, 4020 Linz')).toEqual([
    '4020 Linz',
    'Industriestr. 5',
  ]);
  expect(sameTown({ address: { municipality: 'Linz' } }, '4020 Linz')).toBe(true);
  expect(sameTown({ address: { municipality: 'Lienz' } }, 'Linz')).toBe(false);
});
