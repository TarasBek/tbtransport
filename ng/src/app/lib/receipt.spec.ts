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

test('the VAT table «20,00%» is 20, not 0, and its sums are not the total', () => {
  const r = p(
    'Eni Service\nKundenbeleg\nDatum 23.12.2026 08:15\nZapfsäule 4\nDiesel 48,20 l 1,599 EUR/l\n77,07\nSUMME\nEUR 77,07\nMwSt% Netto MwSt Brutto\nA 20,00% 64,22 12,85 77,07\nBankomat 77,07',
  );
  expect(r).toMatchObject({
    amount: '77,07',
    vat: '20',
    liters: '48,20',
    vendor: 'Eni',
    cat: 'Diesel',
  });
});

test('«inkl. MwSt» names the tax and is still the total', () => {
  const r = p('Parkhaus Mitte\n20.12.2026\nNetto 10,00\nMwSt 20% 2,00\nSumme inkl. MwSt 12,00');
  expect(r).toMatchObject({ amount: '12,00', vat: '20', cat: 'Parken' });
});

test('a tilted photo: the amount is a bit above its label', () => {
  const at = (t: string, x: number, y: number) => ({ t, x, y, w: 80, h: 20 });
  const r = parseReceipt(
    '',
    [
      at('Shell', 10, 10),
      at('Artikel 1', 10, 100),
      at('5,00', 300, 86),
      at('Summe', 10, 130),
      at('12,40', 300, 114),
      at('Bar 20,00', 10, 160),
      at('Rückgeld 7,60', 10, 190),
    ],
    T,
  );
  expect(r.amount).toBe('12,40');
});

test('letters read instead of digits are repaired', () => {
  const r = p('JET\n19.12.2026 10:01\nDiesel 40,00 I\n1,5OO EUR/l\nSumme 6O,0O');
  expect(r).toMatchObject({ amount: '60,00', liters: '40,00' });
});

test('litres without a unit are found by litres x price = total', () => {
  const r = p('Tankstelle Huber GmbH\n24.12.2026\nDiesel\n35,42 1,629\nGesamt 57,70');
  expect(r).toMatchObject({ amount: '57,70', liters: '35,42', vendor: 'Tankstelle Huber GmbH' });
});

test('the price of a litre is not litres', () => {
  expect(p('Avia\nDiesel 1,659 l\n52,31 l\nSumme 86,80').liters).toBe('52,31');
});

test('dates: names of months, spaces, a time stuck to it, and not the one in the future', () => {
  expect(p('Hotel\n24. Dez. 2026').date).toBe('2026-12-24');
  expect(p('Benzina\n21. 12. 2026').date).toBe('2026-12-21');
  expect(p('OMV\n2026-12-23T14:32:00').date).toBe('2026-12-23');
  expect(p('Bon gültig bis 31.01.2027\nPreise seit 01.03.2024\n22.12.2026 09:12').date).toBe(
    '2026-12-22',
  );
});

test('Czech and Polish words with accents', () => {
  const cz = p('Tank ONO\n21.12.2026\nNafta 30,00 l\nK úhradě 1 035,00 Kč\nHotově');
  expect(cz).toMatchObject({ amount: '1035,00', cur: 'CZK', pay: 'Bar' });
  expect(p('Moya\nON 20,00 l\nDo zapłaty 129,80 zł').cur).toBe('PLN');
  expect(p('Celkem 1 250 Kč').amount).toBe('1250,00');
});

test('coffee at a petrol station is food', () => {
  const r = p(
    'OMV Viva\n24.12.2026\nKaffee gross 3,90\nSandwich 4,50\nSumme 8,40\n10% MwSt 0,76\nVisa',
  );
  expect(r).toMatchObject({
    vendor: 'OMV',
    cat: 'Spesen/Essen',
    amount: '8,40',
    vat: '10',
    pay: 'Karte',
  });
});

test('a discount is not the VAT rate and headings are not the shop', () => {
  const r = p('RECHNUNG\nHerzlich willkommen\nWerkstatt Maier\nRabatt 3% -1,50\nSumme 48,50');
  expect(r.vat).toBeUndefined();
  expect(r.vendor).toBe('Werkstatt Maier');
});
