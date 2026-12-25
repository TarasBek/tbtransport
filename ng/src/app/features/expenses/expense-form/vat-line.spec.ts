import { vatLine } from './vat-line';

test('the VAT line: none, without VAT, reclaimed, not reclaimed', () => {
  expect(vatLine({ amount: '', vat: '20', vr: true }).kind).toBe('none');
  expect(vatLine({ amount: '10', vat: '0', vr: true })).toEqual({ kind: 'noVat', sum: 10 });
  const b = vatLine({ amount: '120', vat: '20', vr: true });
  expect(b).toMatchObject({ kind: 'back', net: 100 });
  expect(vatLine({ amount: '120', vat: '20', vr: false })).toMatchObject({
    kind: 'noBack',
    sum: 120,
  });
});
