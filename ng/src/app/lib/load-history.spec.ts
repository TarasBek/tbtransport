import { historyLine } from './load-history';

const eur = (n: number): string => n + ' €';

test('history lines', () => {
  expect(historyLine({ kind: 'bid', at: '', data: { name: 'Taras', price: 500 } }, eur)).toEqual([
    '🙋',
    'hist.bid',
    ' · Taras · 500 €',
  ]);
  expect(historyLine({ kind: 'posted', at: '', data: { direct: true } }, eur)[1]).toBe(
    'hist.postedDirect',
  );
  expect(historyLine({ kind: 'delivered', at: '', data: { price: 9 } }, eur)[2]).toBe('');
  expect(historyLine({ kind: 'price', at: '', data: { old: 400, new: 450 } }, eur)[2]).toBe(
    ': 400 € → 450 €',
  );
  expect(historyLine({ kind: 'weird', at: '' }, eur)).toEqual(['•', 'hist.other', '']);
});
