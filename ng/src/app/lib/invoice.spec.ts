import { vatRule, totals, nextNo } from './invoice';

test('VAT: Austrian carrier to an Austrian client pays 20 %', () => {
  expect(vatRule('AT', 'AT', true, false).rate).toBe(20);
  expect(vatRule('DE', 'DE', false, false).rate).toBe(19);
});
test('VAT: small business never charges VAT, with the Austrian law note', () => {
  const r = vatRule('AT', 'DE', true, true);
  expect(r.rate).toBe(0);
  expect(r.note).toMatch(/§ 6 Abs\. 1 Z 27/);
  expect(vatRule('DE', 'DE', false, true).note).not.toMatch(/§ 6/);
});
test('VAT: another EU country with a VAT number → reverse charge; without one → seller rate', () => {
  const r = vatRule('AT', 'DE', true, false);
  expect(r.rate).toBe(0);
  expect(r.note).toMatch(/Reverse Charge/);
  expect(vatRule('AT', 'DE', false, false).rate).toBe(20);
});
test('VAT: client outside the EU → 0 %, not taxable here', () => {
  const r = vatRule('AT', 'CH', false, false);
  expect(r.rate).toBe(0);
  expect(r.note).toMatch(/Not subject to VAT in AT/);
});
test('totals are rounded to the cent', () => {
  expect(totals(420, 20)).toEqual({ net: 420, vat: 84, total: 504 });
  expect(totals(333.33, 19)).toEqual({ net: 333.33, vat: 63.33, total: 396.66 });
  expect(totals(500, 0)).toEqual({ net: 500, vat: 0, total: 500 });
});
test('invoice numbers count per year and start again in a new year', () => {
  expect(nextNo(null, '2026-12-25')).toEqual({ no: '2026-001', y: '2026', n: 1 });
  expect(nextNo({ y: '2026', n: 41 }, '2026-12-31')).toEqual({ no: '2026-042', y: '2026', n: 42 });
  expect(nextNo({ y: '2026', n: 42 }, '2027-01-02')).toEqual({ no: '2027-001', y: '2027', n: 1 });
});
