import { fromAi, isDoubtful, type AiReceipt } from './ai';

const T = '2026-12-27';
const ai = (o: Partial<AiReceipt>): AiReceipt => ({
  total: 77.07,
  date: '2026-12-23',
  currency: 'EUR',
  vendor: 'Repsol',
  liters: 48.2,
  price_per_liter: 1.599,
  vat_rate: 21,
  net: 63.69,
  vat: 13.38,
  category: 'Diesel',
  payment: 'card',
  ...o,
});

test('the answer becomes the fields of the form', () => {
  expect(fromAi(ai({}), T)).toEqual({
    amount: '77,07',
    date: '2026-12-23',
    liters: '48,20',
    vat: '21',
    vendor: 'Repsol',
    cat: 'Diesel',
    pay: 'Karte',
  });
});

test('what is not on the receipt stays empty; a day in the future is a misreading', () => {
  const r = fromAi(
    ai({ total: 0, date: '2027-01-02', liters: 0, vat_rate: -1, vendor: ' ', payment: 'unknown' }),
    T,
  );
  expect(r).toEqual({ cat: 'Diesel' });
  expect(fromAi(ai({ currency: 'pln', vat_rate: 5.5 }), T)).toMatchObject({
    cur: 'PLN',
    vat: '5,5',
  });
});

test('numbers that do not add up are doubtful; one matching check is enough', () => {
  expect(isDoubtful(ai({}))).toBe(false);
  expect(isDoubtful(ai({ total: 71.07 }))).toBe(true);
  expect(isDoubtful(ai({ total: 82.07, net: 67.83, vat: 14.24 }))).toBe(false);
  expect(isDoubtful(ai({ liters: 0, net: 0 }))).toBe(false);
});
