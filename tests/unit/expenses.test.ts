/* Expenses logic: VAT back, net, how long a vignette is valid. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vigEnd, vrDef, netOf } from '../../shim/pages/logic/expenses.ts';

test('net from gross', () => { assert.equal(netOf({ amount: 120, vat: 20 }), 100); assert.equal(netOf({ amount: 50 }), 50); });
test('VAT back by default – not for 0 %, meals, accommodation', () => {
  assert.equal(vrDef('Diesel', '20'), true); assert.equal(vrDef('Diesel', '0'), false);
  assert.equal(vrDef('Spesen/Essen', 10), false); assert.equal(vrDef('Unterkunft', '13'), false); assert.equal(vrDef('Parken', '20,0'), true);
});
test('vignettes: days in a row, months (end of a shorter month), Austrian yearly to 31 January', () => {
  assert.equal(vigEnd('AT', 'd10', '2026-12-25'), '2027-01-03');
  assert.equal(vigEnd('CZ', 'y', '2026-03-01'), '2027-02-28', '365 days');
  assert.equal(vigEnd('AT', 'm2', '2026-12-31'), '2027-02-28', 'no 31 February');
  assert.equal(vigEnd('SI', 'm1', '2026-01-31'), '2026-02-28');
  assert.equal(vigEnd('AT', 'y', '2026-06-10'), '2027-01-31');
  assert.equal(vigEnd('AT', 'y', '2026-12-05'), '2028-01-31', 'bought in December = next year’s vignette');
  assert.equal(vigEnd('XX', 'y', '2026-06-10'), ''); assert.equal(vigEnd('AT', 'y', '10.06.2026'), '');
});
