import { analyse } from './analyse';
import { fakeFeature } from './fake-route.spec-util';
import { frExact, frTolls } from './frtoll';
import { DEFAULT_CFG, type Plan, type PlCfg, type Route } from './model';
import { fdur, type Fmt, itemName, priceNote, sumLine, vigLabel } from './notes';
import { coveredBy, dieselByCountry, totals } from './plan';
import { pickVig, plEst, price, spPrice, tripDays } from './prices';
import { SP0 } from './tariffs';
import { plzQ, postalHits } from './places';

const WINTER = new Date(2026, 1, 10);
const cfg = (p: Partial<PlCfg> = {}): PlCfg => ({ ...structuredClone(DEFAULT_CFG), ...p });
const plan = (route: Route, p: Partial<Plan> = {}): Plan => ({
  route,
  avoid: {},
  det: {},
  cfg: cfg(),
  days: '',
  now: WINTER,
  ...p,
});
/** Lyon → Milano → Wien → Budapest, toll roads in France and Italy, vignettes in AT and HU */
function europe(): Route {
  const f = fakeFeature(
    [
      [4.8, 45.7],
      [9.2, 45.5],
      [16.4, 48.2],
      [19.0, 47.5],
    ],
    {
      toll: [
        [5, 40],
        [70, 110],
      ],
      vignette: true,
    },
  );
  return analyse(f, cfg());
}
const words: Record<string, string> = {
  'pl.vig.days': '{n} днів',
  'pl.vig.year': 'рік',
  'pl.note.rate': '≈ {r} €/км',
  'pl.dur.h': '{h} год',
  'pl.dur.m': '{m} хв',
};
const f: Fmt = {
  t: (k, p) =>
    (words[k] ?? k + (p ? JSON.stringify(p) : '')).replace(/\{(\w+)\}/g, (a, x: string) =>
      String(p?.[x] ?? a),
    ),
  locale: 'de-AT',
};

describe('planner: stretches and prices', () => {
  it('finds vignettes and distance tolls in the right countries, in driving order', () => {
    const R = europe();
    const kinds = R.items.map((it) => it.kind + ':' + it.cc);
    expect(kinds).toContain('vig:AT');
    expect(kinds).toContain('vig:HU');
    expect(kinds.some((k) => k === 'km:FR')).toBe(true);
    expect(kinds.some((k) => k === 'km:IT')).toBe(true);
    expect(R.items.map((it) => it.a)).toEqual([...R.items.map((it) => it.a)].sort((a, b) => a - b));
    expect(R.cum[R.cum.length - 1]).toBeCloseTo(R.km, 6);
  });

  it('picks the cheapest vignette that covers the days', () => {
    expect(pickVig(cfg(), 'AT', 1, WINTER)?.days).toBe(1);
    expect(pickVig(cfg(), 'AT', 5, WINTER)?.days).toBe(10);
    expect(pickVig(cfg(), 'AT', 500, WINTER)?.days).toBeGreaterThanOrEqual(365);
    expect(pickVig(cfg({ vig: { AT_0: 1 } }), 'AT', 1, WINTER)?.price).toBe(1);
    expect(pickVig(cfg(), 'DE', 1, WINTER)).toBeNull();
  });

  it('a vignette already bought costs nothing; days come from the field or 9 h of driving a day', () => {
    const R = europe(),
      at = R.items.find((it) => it.id === 'v_AT');
    expect(at).toBeDefined();
    if (!at) return;
    expect(price(plan(R), at)).toBeGreaterThan(0);
    expect(price(plan(R, { cfg: cfg({ own: { AT: true } }) }), at)).toBe(0);
    expect(tripDays(plan(R, { days: '3,5' }))).toBe(4);
    expect(tripDays(plan({ ...R, min: 20 * 60 }))).toBe(3);
  });

  it('summer prices and French class 2', () => {
    const mil = SP0.find((s) => s.id === 'mil');
    expect(mil).toBeDefined();
    if (!mil) return;
    expect(spPrice(cfg(), mil, WINTER)).toBe(mil.p);
    expect(spPrice(cfg(), mil, new Date(2026, 6, 1))).toBe(mil.ps);
    expect(spPrice(cfg({ frcls: 2 }), mil, WINTER)).toBeCloseTo(mil.p * 1.5, 6);
  });

  it('Poland: a gate motorway costs one or two gates', () => {
    const R = analyse(
      fakeFeature(
        [
          [18.9, 50.1],
          [19.95, 50.1],
        ],
        { n: 40 },
      ),
      cfg(),
    );
    const it = { id: 'k', kind: 'km' as const, cc: 'PL', a: 0, b: 40, km: 70, ff: null };
    expect(plEst(R, it).zl).toBe(36);
    expect(plEst(R, { ...it, b: 5 }).zl).toBe(18);
  });

  it('totals: avoided stretches with a detour are not paid; a bigger detour covers a smaller one', () => {
    const R = europe(),
      [a] = R.items;
    const p0 = plan(R);
    const det = {
      ok: true as const,
      v: 2,
      i0: a.a,
      i1: a.b,
      km: 10,
      min: 10,
      dKm: 5,
      dMin: 8,
      pts: [],
      anch: [],
      toEnd: false,
      bIn: null,
      bOut: null,
    };
    const p1 = plan(R, { avoid: { [a.id]: true }, det: { [a.id]: det } });
    expect(totals(p1).tot).toBeCloseTo(totals(p0).tot - price(p0, a), 6);
    expect(totals(p1).dKm).toBe(5);
    const km = (q: Plan) => dieselByCountry(q).reduce((s, r) => s + r.km, 0);
    expect(km(p1)).toBeCloseTo(km(p0) + 5, 6);
    const small = { ...a, id: 'x', a: a.a + 1, b: a.b - 1 };
    expect(
      coveredBy(plan({ ...R, items: [...R.items, small] }, { avoid: p1.avoid, det: p1.det }), small)
        ?.id,
    ).toBe(a.id);
  });
});

describe('planner: texts', () => {
  it('vignette labels, durations and the saved-route line', () => {
    expect(vigLabel(f, 10)).toBe('10 днів');
    expect(vigLabel(f, 365)).toBe('рік');
    expect(fdur(f, 125)).toBe('2 год 5 хв');
    expect(fdur(f, -20)).toBe('−20 хв');
    const R = europe();
    expect(itemName(f, R.items[0])).toContain('pl.item');
    expect(
      sumLine(f, plan(R, { avoid: { a: true, b: true } }), { tot: 0, dKm: 0, dMin: 0 }),
    ).toContain('pl.sum.det2');
  });

  it('a distance toll note shows the rate per km', () => {
    const R = analyse(
      fakeFeature(
        [
          [13, 47],
          [14, 47],
        ],
        { toll: [[0, 60]] },
      ),
      cfg({ km: { AT: 0.2 } }),
    );
    const it = { id: 'k', kind: 'km' as const, cc: 'AT', a: 0, b: 60, km: 70, ff: null };
    expect(priceNote(f, plan(R, { cfg: cfg({ km: { AT: 0.2 } }) }), it)).toBe('≈ 0,2 €/км');
  });
});

describe('planner: French exact tolls and postal codes', () => {
  it('prices a pair of toll stations the route passes', () => {
    const R = analyse(
      fakeFeature(
        [
          [4.0, 46.0],
          [5.0, 46.0],
        ],
        { n: 100 },
      ),
      cfg(),
    );
    const F = frTolls({
      st: [
        ['PEAGE A', [[46.0, 4.2]], 0],
        ['PEAGE B', [[46.0, 4.8]], 0],
      ],
      p: [[0, 1, 7.5, 11]],
      o: [],
    });
    const segs = frExact(R, F);
    expect(segs).toHaveLength(1);
    expect(segs[0].c).toEqual([7.5, 11]);
    expect(segs[0].a).toBeLessThan(segs[0].b);
  });

  it('reads postal codes with a country prefix', () => {
    expect(plzQ('A-1100')).toEqual({ q: '1100', cc: 'AT' });
    expect(plzQ('1100')).toEqual({ q: '1100', cc: '' });
    expect(plzQ('Wien')).toBeNull();
    const hits = postalHits(
      [
        {
          position: { lat: 48.17, lon: 16.38 },
          address: {
            municipality: 'Wien',
            countryCode: 'AT',
            postalCode: '1100',
            municipalitySubdivision: 'Favoriten',
          },
        },
        {
          position: { lat: 48.17, lon: 16.38 },
          address: { municipality: 'Wien', countryCode: 'AT', postalCode: '1100' },
        },
        {
          position: { lat: 50, lon: 8 },
          address: { municipality: 'X', countryCode: 'US', postalCode: '1100' },
        },
      ],
      '1100',
    );
    expect(hits).toHaveLength(1);
    expect(hits[0].pz).toBe('1100 · Favoriten');
  });
});
