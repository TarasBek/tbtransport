/* Expenses logic: VAT back, net, how long a vignette is valid. */
import { vigEnd, vrDef, netOf } from './expenses';

test('net from gross', () => {
  expect(netOf({ amount: 120, vat: 20 })).toBe(100);
  expect(netOf({ amount: 50 })).toBe(50);
});
test('VAT back by default – not for 0 %, meals, accommodation', () => {
  expect(vrDef('Diesel', '20')).toBe(true);
  expect(vrDef('Diesel', '0')).toBe(false);
  expect(vrDef('Spesen/Essen', 10)).toBe(false);
  expect(vrDef('Unterkunft', '13')).toBe(false);
  expect(vrDef('Parken', '20,0')).toBe(true);
});
test('vignettes: days in a row, months (end of a shorter month), Austrian yearly to 31 January', () => {
  expect(vigEnd('AT', 'd10', '2026-12-25')).toBe('2027-01-03');
  expect(vigEnd('CZ', 'y', '2026-03-01')).toBe('2027-02-28');
  expect(vigEnd('AT', 'm2', '2026-12-31')).toBe('2027-02-28');
  expect(vigEnd('SI', 'm1', '2026-01-31')).toBe('2026-02-28');
  expect(vigEnd('AT', 'y', '2026-06-10')).toBe('2027-01-31');
  expect(vigEnd('AT', 'y', '2026-12-05')).toBe('2028-01-31');
  expect(vigEnd('XX', 'y', '2026-06-10')).toBe('');
  expect(vigEnd('AT', 'y', '10.06.2026')).toBe('');
});
