import { addressLine, roundPos } from './address';

test('an address in one line', () => {
  expect(
    addressLine({
      streetName: 'Laaer-Berg-Straße',
      streetNumber: '47',
      postalCode: '1100',
      municipality: 'Wien',
      countryCode: 'AT',
    }),
  ).toBe('Laaer-Berg-Straße 47, 1100 Wien, AT');
  expect(addressLine({ municipality: 'Linz' })).toBe('Linz');
  expect(addressLine(null)).toBe('');
  expect(roundPos([48.1234567, 16.7654321])).toEqual([48.12346, 16.76543]);
});
