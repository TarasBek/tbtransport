import { ccOf, cleanVat, firmMissing, firmProblem, firmReady, locks, partyOf } from './firm';

test('country from the UID, else from the address', () => {
  expect(ccOf({ vat: 'ATU123' })).toBe('AT');
  expect(ccOf({ vat: '', firm: { country: 'DE' } })).toBe('DE');
});

test('ready, party, locks', () => {
  expect(firmReady({ company: 'X', firm: { addr: 'a', city: 'c', country: 'AT' } })).toBe(true);
  expect(firmReady({ company: 'X', firm: { addr: 'a' } })).toBe(false);
  expect(partyOf({ name: 'T', vat: 'ATU1' }).country).toBe('AT');
  expect(locks({ vat: 'ATU1', vat_status: 'ok' })).toEqual({
    vat: true,
    name: false,
    recheck: true,
  });
  expect(locks({ vat: 'ATU1', vat_status: 'ok', admin: true }).vat).toBe(false);
});

test('typed data: first problem, and what is missing', () => {
  expect(firmProblem({ country: 'AUT', iban: '', email: '' })).toBe('firm.err.country');
  expect(firmProblem({ country: 'AT', iban: 'AT611904300234573201', email: 'a@b.at' })).toBeNull();
  expect(
    firmMissing(
      { company: 'X', addr: 'a', zip: '1', city: 'W', country: 'AT', email: 'e' },
      false,
      false,
      '2026-12-25',
    ),
  ).toEqual([]);
  expect(
    firmMissing({ company: 'X', ins_until: '2026-01-01' }, true, false, '2026-12-25'),
  ).toContain('firm.miss.insOld');
  expect(cleanVat('atu 123-45')).toBe('ATU12345');
});
