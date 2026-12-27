import { parseOffer, type TownCheck } from './offer';

const T = '2026-12-27'; /* a Sunday */
const TOWNS: Record<string, string> = { Zaragoza: 'ES', Paris: 'FR', Wien: 'AT', Lyon: 'FR' };
const isTown: TownCheck = (n) => TOWNS[n] ?? '';
const p = (s: string) => parseOffer(s, T, isTown);

test('the message of the owner: codes of departments, sizes, weight, two curtain vans', () => {
  const o = p(
    'BE44 Grace Hollogne at 10h00 (2 C/S van required)\nto\nFR93 Tremblay en France\n4 wheels // 180x180x80 // 1100 kg',
  );
  expect(o.from).toEqual({ cc: 'BE', plz: '44', town: 'Grace Hollogne' });
  expect(o.to).toEqual({ cc: 'FR', plz: '93', town: 'Tremblay en France' });
  expect(o).toMatchObject({ kg: 1100, vans: 2, needs: ['curtain'], more: 0 });
  expect(o.pieces).toEqual([{ n: 1, l: 180, w: 180, h: 80 }]);
  expect(o.load).toEqual({ day: '', time: '10:00', asap: false });
  expect(o.unload.time).toBe('');
});

test('an advert from an exchange, in one line', () => {
  const o = p(
    'Завантаження: ES, 46940 Manises (Сьогодні, 12:30), Розвантаження: FR, 93290 Tremblay-en-France (Завтра, 12:30), 0.2 t, бортовий, штора, FTL, Інші вимоги: caddy',
  );
  expect(o.from).toEqual({ cc: 'ES', plz: '46940', town: 'Manises' });
  expect(o.to).toEqual({ cc: 'FR', plz: '93290', town: 'Tremblay-en-France' });
  expect(o.load).toMatchObject({ day: '2026-12-27', time: '12:30' });
  expect(o.unload).toMatchObject({ day: '2026-12-28', time: '12:30' });
  expect(o.kg).toBe(200);
  expect(o.needs).toEqual(['curtain']);
});

test('names only, an arrow, pallets, an offered price', () => {
  const o = p('Zaragoza → Paris, 2 pallets, 350kg, asap, 700€');
  expect([o.from?.town, o.to?.town]).toEqual(['Zaragoza', 'Paris']);
  expect(o).toMatchObject({ kg: 350, pallets: 2, offered: 700 });
  expect(o.load.asap).toBe(true);
});

test('dates before the places, a postal code before the town, a phone number', () => {
  const o = p(
    'Load 28.12. 08:00 80331 München (DE)\nUnload 29/12 14:00-16:00 Lyon, FR\n3 colli 120x80x100 cm, 450 kg\nTel +49 170 1234567',
  );
  expect(o.from).toEqual({ cc: 'DE', plz: '80331', town: 'München' });
  expect(o.to).toEqual({ cc: 'FR', plz: '', town: 'Lyon' });
  expect(o.load).toMatchObject({ day: '2026-12-28', time: '08:00' });
  expect(o.unload).toMatchObject({ day: '2026-12-29', time: '14:00' });
  expect(o.pieces).toEqual([{ n: 3, l: 120, w: 80, h: 100 }]);
});

test('sizes: a number of pieces, metres, millimetres, slashes', () => {
  const s = (x: string) => p(x).pieces;
  expect(s('2x120x80x90')).toEqual([{ n: 2, l: 120, w: 80, h: 90 }]);
  expect(s('4 x 120x80')).toEqual([{ n: 1, l: 120, w: 80, h: 0 }].map((x) => ({ ...x, n: 4 })));
  expect(s('1,20 x 0,80 x 1,10 m')).toEqual([{ n: 1, l: 120, w: 80, h: 110 }]);
  expect(s('1200x800x1500 mm')).toEqual([{ n: 1, l: 120, w: 80, h: 150 }]);
  expect(s('240/60/50')).toEqual([{ n: 1, l: 240, w: 60, h: 50 }]);
});

test('weights: thousands, tonnes, pieces; a 3.5 t van is not a weight', () => {
  expect(p('1.100 kg').kg).toBe(1100);
  expect(p('1 100 kg').kg).toBe(1100);
  expect(p('0,85 t').kg).toBe(850);
  expect(p('3 x 200 kg').kg).toBe(600);
  expect(p('3.5t van, 400 kg')).toMatchObject({ kg: 400, needs: ['big'] });
});

test('days of the week, no ADR, next year, am / pm; an empty text finds nothing', () => {
  expect(p('A-1100 Wien Tuesday 8 am').load).toMatchObject({ day: '2026-12-29', time: '08:00' });
  expect(p('PL 30-001 Krakow 03.01. 2pm').load).toMatchObject({ day: '2027-01-03', time: '14:00' });
  expect(p('no ADR, tail lift').needs).toEqual(['tail']);
  expect(p('ADR').needs).toEqual(['adr']);
  expect(p('hello')).toMatchObject({ from: null, to: null, kg: 0, pieces: [] });
});
