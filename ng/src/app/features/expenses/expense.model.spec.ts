import { blankDraft, draftOf, problem, recordOf, toExpense, byNewest } from './expense.model';

test('old records get every field, VAT back follows the usual rule', () => {
  const x = toExpense('e1', { date: '2026-12-20', cat: 'Spesen/Essen', amount: '18.9', vat: 10 });
  expect(x.vr).toBe(false);
  expect(x.amount).toBe(18.9);
  expect(x.files).toEqual([]);
  expect(toExpense('e2', {}).cat).toBe('Sonstiges');
  expect(toExpense('e3', { cat: 'Diesel' }).vat).toBe(20);
});

test('a new form: today, diesel 20 %, VAT back unless switched off last time', () => {
  expect(blankDraft().vr).toBe(true);
  expect(blankDraft('Diesel', true).vr).toBe(false);
  expect(blankDraft('Versicherung').vat).toBe('0');
});

test('the form checks date, amount and the vignette end', () => {
  const d = blankDraft();
  expect(problem(d)).toBe('expenses.msg.amount');
  expect(problem({ ...d, amount: '84,50' })).toBe(null);
  expect(problem({ ...d, amount: '1', date: '' })).toBe('expenses.msg.date');
  expect(problem({ ...d, amount: '1', vigC: 'AT' })).toBe('expenses.msg.vignetteTo');
});

test('stored record: numbers, litres only for diesel, vignette only for the toll category', () => {
  const r = recordOf({
    ...blankDraft('Parken'),
    amount: '12,5',
    liters: '40',
    vigC: 'AT',
    vigTo: '2026-12-31',
  });
  expect(r['amount']).toBe(12.5);
  expect(r['liters']).toBe(0);
  expect(r['vigC']).toBe('');
  const v = recordOf({
    ...blankDraft('Maut/Vignette'),
    amount: '9,6',
    vigC: 'AT',
    vigT: 'd10',
    vigFrom: '2026-12-20',
    vigTo: '2026-12-29',
  });
  expect(v['vigTo']).toBe('2026-12-29');
  expect(recordOf({ ...blankDraft(), amount: '5', vat: '0' })['vr']).toBe(false);
});

test('editing keeps what was stored and notices a hand-changed vignette end', () => {
  const x = toExpense('e', {
    date: '2026-12-20',
    cat: 'Maut/Vignette',
    amount: 9.6,
    vat: 20,
    vigC: 'AT',
    vigT: 'd10',
    vigFrom: '2026-12-20',
    vigTo: '2027-01-05',
  });
  const d = draftOf(x);
  expect(d.amount).toBe('9,6');
  expect(d.vigManual).toBe(true);
  expect(recordOf(d)['vigTo']).toBe('2027-01-05');
});

test('newest first', () => {
  const a = toExpense('a', { date: '2026-12-01', created: '1' }),
    b = toExpense('b', { date: '2026-12-02' });
  expect([a, b].sort(byNewest).map((x) => x.id)).toEqual(['b', 'a']);
});
