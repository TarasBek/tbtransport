import { costs, missing, priceFor, problems, timing, withRests, type Leg, type Van } from './quote';
import { parseOffer } from './offer';
import { no, yes } from './reply';

const VAN: Van = { kg: 960, l: 217, w: 171, h: 130, doorW: 0, doorH: 0 };
const T = '2026-12-27';
const keys = (s: string, v = VAN) => problems(parseOffer(s, T), v).map((r) => r.key);
const leg = (km: number, min: number, toll = 0): Leg => ({ km, min, toll });

test('too heavy and too wide for the Doblo, curtain wished', () => {
  expect(keys('180x180x80 1100 kg C/S van')).toEqual(['pl.q.heavy', 'pl.q.big', 'pl.q.curtain']);
});

test('what fits: turned, two pallets; three pallets do not', () => {
  expect(keys('160x200x120 900 kg')).toEqual([]);
  expect(keys('2 pallets')).toEqual([]);
  expect(keys('3x 120x100x90')).toEqual([]);
  expect(keys('4 pallets')).toEqual(['pl.q.many']);
  expect(keys('120x80x140')).toEqual(['pl.q.big']);
  expect(keys('120x80x125', { ...VAN, doorH: 120 })).toEqual(['pl.q.big']);
  expect(keys('5000 kg 900x900x900', { kg: 0, l: 0, w: 0, h: 0, doorW: 0, doorH: 0 })).toEqual([]);
});

test('rests: none on a short way, a break after 4.5 h, a night after 10 h', () => {
  expect(withRests(200)).toBe(200);
  expect(withRests(300)).toBe(345);
  expect(withRests(735)).toBe(735 + 90 + 420);
});

test('too late for the loading, unloading on a Sunday', () => {
  const now = new Date(2026, 11, 26, 16, 0);
  const o = parseOffer(
    'ES 46940 Manises 26.12. 17:00\nFR 93290 Tremblay 27.12. 12:30',
    '2026-12-26',
  );
  const t = timing(o, leg(324, 168), leg(1405, 735), now);
  expect(t).toMatchObject({ late: true, unloadLate: true, sunday: true });
  expect(timing(o, leg(20, 20), leg(300, 200), now)).toMatchObject({
    late: false,
    unloadLate: false,
  });
});

test('costs count the empty run once and no way back; the price is round', () => {
  const m = costs(leg(100, 60, 5), leg(300, 180, 20), 0.1);
  expect(m.diesel).toBeCloseTo(40);
  expect(m.toll).toBe(25);
  expect(m.all).toBeCloseTo(40 + 25 + 32);
  expect(priceFor(350, 0.65)).toBe(230);
});

test('the answer: price, times, what is missing; or a polite no', () => {
  const o = parseOffer('BE44 Liege\nFR93 Tremblay\n400 kg', T);
  const a = yes(
    {
      from: 'Liège',
      to: 'Tremblay',
      lt: 170,
      tt: 190,
      price: 240,
      van: 'Doblo',
      size: VAN,
      missing: missing(o),
    },
    'en',
  );
  expect(a).toContain('LT: 3 h\nTT: 4 h\nPrice: 240 € net');
  expect(a).toContain('Please send me: loading date, unloading date and time, cargo dimensions');
  expect(no(VAN, 'de')).toContain('max. 960 kg, 217 × 171 × 130 cm');
});
