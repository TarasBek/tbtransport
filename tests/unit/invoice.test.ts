import test from 'node:test';
import assert from 'node:assert/strict';
import { vatRule, totals, nextNo } from '../../shim/lib/invoice.ts';

test('VAT: Austrian carrier to an Austrian client pays 20 %', () => {
  assert.equal(vatRule('AT', 'AT', true, false).rate, 20);
  assert.equal(vatRule('DE', 'DE', false, false).rate, 19);
});
test('VAT: small business never charges VAT, with the Austrian law note', () => {
  const r = vatRule('AT', 'DE', true, true);
  assert.equal(r.rate, 0); assert.match(r.note, /§ 6 Abs\. 1 Z 27/);
  assert.doesNotMatch(vatRule('DE', 'DE', false, true).note, /§ 6/);
});
test('VAT: another EU country with a VAT number → reverse charge; without one → seller rate', () => {
  const r = vatRule('AT', 'DE', true, false);
  assert.equal(r.rate, 0); assert.match(r.note, /Reverse Charge/);
  assert.equal(vatRule('AT', 'DE', false, false).rate, 20);
});
test('VAT: client outside the EU → 0 %, not taxable here', () => {
  const r = vatRule('AT', 'CH', false, false);
  assert.equal(r.rate, 0); assert.match(r.note, /Not subject to VAT in AT/);
});
test('totals are rounded to the cent', () => {
  assert.deepEqual(totals(420, 20), { net: 420, vat: 84, total: 504 });
  assert.deepEqual(totals(333.33, 19), { net: 333.33, vat: 63.33, total: 396.66 });
  assert.deepEqual(totals(500, 0), { net: 500, vat: 0, total: 500 });
});
test('invoice numbers count per year and start again in a new year', () => {
  assert.deepEqual(nextNo(null, '2026-12-25'), { no: '2026-001', y: '2026', n: 1 });
  assert.deepEqual(nextNo({ y: '2026', n: 41 }, '2026-12-31'), { no: '2026-042', y: '2026', n: 42 });
  assert.deepEqual(nextNo({ y: '2026', n: 42 }, '2027-01-02'), { no: '2027-001', y: '2027', n: 1 });
});
