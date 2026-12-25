/* Receipt reader: sums, dates, litres and VAT from real-looking receipt texts in several countries. */
import { parseReceipt } from './receipt';
const T = '2026-12-25';
const p = (txt: string) => parseReceipt(txt, null, T);

test('Austrian OMV fuel receipt', () => {
  const r = p(
    'OMV Tankstelle\nWien Süd\n24.12.2026 14:32\nDiesel 52,31 l x 1,659\nEUR 86,78\nSUMME EUR 86,78\nMwSt 20% 14,46\nNetto 72,32\nBankomat',
  );
  expect(r.amount).toBe('86,78');
  expect(r.date).toBe('2026-12-24');
  expect(r.liters).toBe('52,31');
  expect(Number(r.vat)).toBe(20);
  expect(r.vendor).toBe('OMV');
  expect(r.cat).toBe('Diesel');
});

test('Polish Orlen receipt is marked as PLN', () => {
  const r = p(
    'ORLEN S.A.\nStacja 1234\n2026-12-20\nON Verva 40,00 l\nSUMA PLN 259,60\nPTU A 23% 48,54\nKarta',
  );
  expect(r.amount).toBe('259,60');
  expect(r.cur).toBe('PLN');
  expect(r.date).toBe('2026-12-20');
  expect(r.liters).toBe('40,00');
});

test('change given is not the total', () => {
  const r = p('Shell\n23.12.26\nDiesel 30,00 l\nSumme 49,77\nGegeben bar 50,00\nRückgeld 0,23');
  expect(r.amount).toBe('49,77');
  expect(r.date).toBe('2026-12-23');
});

test('toll receipt is a toll, not diesel', () => {
  const r = p('ASFINAG\nStreckenmaut A13\n22.12.2026\nBetrag EUR 12,50\nUSt 20%');
  expect(r.cat).toBe('Maut/Vignette');
  expect(r.amount).toBe('12,50');
});

test('lines split by the camera are joined back into rows', () => {
  const lines = [
    { t: 'Galp', x: 10, y: 10, w: 80, h: 20 },
    { t: 'TOTAL', x: 10, y: 200, w: 60, h: 20 },
    { t: '64,90', x: 300, y: 203, w: 60, h: 20 },
    { t: '21/12/2026', x: 10, y: 60, w: 120, h: 20 },
  ];
  const r = parseReceipt(lines.map((l) => l.t).join('\n'), lines, T);
  expect(r.amount).toBe('64,90');
  expect(r.date).toBe('2026-12-21');
  expect(r.vendor).toBe('Galp');
});

test('nothing readable gives an empty result, not a guess', () => {
  const r = p('###\n~~~');
  expect(!r.amount && !r.date && !r.liters).toBeTruthy();
});
