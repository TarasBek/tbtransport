import { analyse } from './analyse';
import { calcRoute } from './choose';
import { detour, PlannerError } from './detour';
import { fakeFeature, fakeRoutes } from './fake-route.spec-util';
import { gmLinks, gmUrl, gmWholeUrl } from './gmaps';
import { asNavApp, mapyUrl, mapyWholeUrl, partUrl, wazeUrl } from './nav';
import {
  DEFAULT_CFG,
  isDet,
  type Place,
  type Plan,
  type Route,
  type TtFeature,
  type TtRouteArgs,
} from './model';
import { packRoute, unpackRoute } from './pack';
import { mapView } from './map';

const now = new Date(2026, 1, 10);
const cfg = () => structuredClone(DEFAULT_CFG);
const wien: Place = { label: 'Wien, AT', g: [48.2, 16.37], cc: 'AT' };
const lyon: Place = { label: 'Lyon, FR', g: [45.76, 4.84], cc: 'FR' };
const plan = (route: Route, p: Partial<Plan> = {}): Plan => ({
  route,
  avoid: {},
  det: {},
  cfg: cfg(),
  days: '',
  now,
  ...p,
});
const base = { from: wien, to: lyon, via: null, days: '', noCC: {}, cfg: cfg(), now, fr: null };

describe('planner: detours', () => {
  it('a vignette country: the detour runs border to border, with points just inside it', async () => {
    const R = analyse(
      fakeFeature(
        [
          [16.37, 48.2],
          [11.0, 47.0],
          [4.84, 45.76],
        ],
        { vignette: true, toll: [[70, 110]] },
      ),
      cfg(),
    );
    const at = R.items.find((it) => it.id === 'v_AT');
    expect(at).toBeDefined();
    if (!at) return;
    const d = await detour(plan(R, { avoid: { v_AT: true } }), at, fakeRoutes());
    expect(d.ok).toBe(true);
    expect(d.i0).toBe(0);
    expect(d.i1).toBeGreaterThan(at.b);
    expect(d.anch.length).toBeGreaterThan(0);
    expect(d.bIn).not.toBeNull();
  });

  it('no way round → PlannerError no_route', async () => {
    const R = analyse(
      fakeFeature(
        [
          [13, 47],
          [14, 47],
        ],
        { toll: [[5, 55]] },
      ),
      cfg(),
    );
    const it = R.items[0];
    const err = await detour(plan(R), it, async () => []).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(PlannerError);
    expect((err as PlannerError).code).toBe('no_route');
  });

  it('Google Maps: parts around an avoided stretch, and the whole road in one link', async () => {
    const R = analyse(
      fakeFeature(
        [
          [16.37, 48.2],
          [11.0, 47.0],
          [4.84, 45.76],
        ],
        { vignette: true },
      ),
      cfg(),
    );
    const at = R.items.find((it) => it.id === 'v_AT');
    if (!at) throw new Error('no vignette');
    const p0 = plan(R),
      e = { from: wien, to: lyon, via: null };
    expect(gmLinks(p0, e)).toHaveLength(1);
    const d = await detour(plan(R, { avoid: { v_AT: true } }), at, fakeRoutes());
    const p1 = plan(R, { avoid: { v_AT: true }, det: { v_AT: d } });
    const L = gmLinks(p1, e);
    expect(L.map((l) => l.k)).toEqual(['n', 'a', 'n']);
    expect(L[1].u).toContain('dirflg=t');
    expect(gmWholeUrl(p1, e)).toContain('waypoints=');
    expect(gmUrl([1, 2], [3, 4], [])).toBe(
      'https://www.google.com/maps/dir/?api=1&origin=1.00000,2.00000&destination=3.00000,4.00000&travelmode=driving',
    );
    const free = decodeURIComponent(partUrl('mapy', L[1]));
    expect(free).toContain('waypoints='); /* led over the toll-free road by points */
    expect(partUrl('google', L[1])).toBe(L[1].u);
    expect(partUrl('waze', L[2])).toBe(wazeUrl(lyon.g));
    const whole = new URL(mapyWholeUrl(p1, e)).searchParams.get('waypoints')?.split(';') ?? [];
    expect(whole.length).toBeGreaterThan(4);
    expect(whole.length).toBeLessThanOrEqual(15);
    expect(mapView(p1).segs.find((s) => s.it.id === 'v_AT')?.det).toBeTruthy();
  });
});

describe('planner: links for navigation apps', () => {
  it('Mapy.com wants «lon,lat» and at most 15 points', () => {
    const u = new URL(mapyUrl([48.2, 16.37], [45.76, 4.84], Array(20).fill([47, 11])));
    expect(u.origin + u.pathname).toBe('https://mapy.com/fnc/v1/route');
    expect(u.searchParams.get('start')).toBe('16.37000,48.20000');
    expect(u.searchParams.get('end')).toBe('4.84000,45.76000');
    expect(u.searchParams.get('waypoints')?.split(';')).toHaveLength(15);
  });
  it('Waze gets the destination; an unknown choice means Google Maps', () => {
    expect(wazeUrl([45.76, 4.84])).toBe('https://waze.com/ul?ll=45.76000%2C4.84000&navigate=yes');
    expect(asNavApp('waze')).toBe('waze');
    expect(asNavApp('x')).toBe('google');
    expect(asNavApp(null)).toBe('google');
  });
});

describe('planner: route choice and saved routes', () => {
  it('«auto» compares the toll route with the toll-free one by money and driver time', async () => {
    const r = await calcRoute({ ...base, mode: 'auto' }, fakeRoutes({ toll: [[0, 60]] }));
    expect(['pl.note.autoFree', 'pl.note.autoToll', 'pl.note.autoTollSame']).toContain(r.note.k);
    expect(r.note.p?.['a']).toBeTypeOf('number');
    const fast = await calcRoute({ ...base, mode: 'fast' }, fakeRoutes());
    expect(fast.note.k).toBe('pl.note.fast');
  });

  /* Zaragoza → Clermont-Ferrand: 911 km / 9:02 along the coast, 786 km / 9:10 over the Pyrenees */
  const twoRoads = (short: { km: number; min: number }) => async (a: TtRouteArgs) => {
    const make = (km: number, min: number, toll: [number, number][] = []) => {
      const f = fakeFeature(a.locations, { toll });
      f.properties.summary = { lengthInMeters: km * 1000, travelTimeInSeconds: min * 60 };
      return f;
    };
    if (!a.avoid?.includes('tollRoads')) return [make(900, 535, [[0, 60]])];
    return [a.routeType === 'short' ? make(short.km, short.min) : make(911, 542)];
  };
  const fr = { from: { ...lyon, g: [44, 1] as [number, number] }, to: lyon };

  it('«auto» takes a much shorter toll-free road that is only a few minutes slower', async () => {
    const r = await calcRoute({ ...base, ...fr, mode: 'auto' }, twoRoads({ km: 786, min: 550 }));
    expect(Math.round(r.best.route.km)).toBe(786);
    expect(r.note.k).toBe('pl.note.autoFree');
  });

  it('«auto» keeps the faster toll-free road when the short one costs too much time', async () => {
    const r = await calcRoute({ ...base, ...fr, mode: 'auto' }, twoRoads({ km: 786, min: 700 }));
    expect(Math.round(r.best.route.km)).toBe(911);
  });

  /* every kind of request gets its own road: [km, min] */
  const roads =
    (o: Partial<Record<string, [number, number]>>) =>
    async (a: TtRouteArgs): Promise<TtFeature[]> => {
      const r = o[a.routeType + (a.avoid ? '0' : '') + (a.maxAlternatives ? '+' : '')];
      if (!r) throw new Error('busy');
      const f = fakeFeature(a.locations, { toll: a.avoid ? [] : [[0, 60]] });
      f.properties.summary = { lengthInMeters: r[0] * 1000, travelTimeInSeconds: r[1] * 60 };
      return [f];
    };

  it('a road only the balanced request finds wins; the others stay in the list', async () => {
    const fn = roads({ fast: [900, 535], fast0: [911, 542], eco0: [780, 545], short0: [760, 700] });
    const r = await calcRoute({ ...base, ...fr, mode: 'auto' }, fn);
    expect(Math.round(r.best.km)).toBe(780);
    expect(r.options[0]).toBe(r.best);
    expect(r.options.map((o) => Math.round(o.km))).toEqual(expect.arrayContaining([760, 900]));
    expect(r.partial).toBe(true);
    const short = await calcRoute({ ...base, ...fr, mode: 'short' }, fn);
    expect(Math.round(short.best.km)).toBe(760);
    const fast = await calcRoute({ ...base, ...fr, mode: 'fast' }, fn);
    expect(Math.round(fast.best.km)).toBe(900);
  });

  it('a dear stretch gets a detour when only that pays off', async () => {
    const fn = async (a: TtRouteArgs): Promise<TtFeature[]> => {
      const [p, q] = [a.locations[0], a.locations[a.locations.length - 1]],
        whole = Math.abs(p[1] - 44) < 0.01 && Math.abs(q[1] - lyon.g[0]) < 0.01;
      const f = fakeFeature(a.locations, { toll: a.avoid ? [] : [[20, 40]] });
      const s = f.properties.summary;
      if (a.avoid && whole) s.travelTimeInSeconds *= 2;
      return [f];
    };
    const r = await calcRoute({ ...base, ...fr, mode: 'auto' }, fn);
    expect(Object.keys(r.best.det)).toHaveLength(1);
    expect(r.best.toll).toBe(0);
  });

  it('Google may not turn onto a toll road on a toll-free route; Mapy.com plans itself', async () => {
    const R = analyse(
      fakeFeature([
        [1, 44],
        [2, 48],
        [8, 49],
      ]),
      cfg(),
    );
    const [l] = gmLinks(plan(R), {
      from: { ...lyon, g: [44, 1] },
      to: { ...lyon, g: [49, 8] },
      via: null,
    });
    expect(l.u).toContain('dirflg=t');
    expect(l.u.split('+to:')).toHaveLength(4);
    expect(partUrl('mapy', l)).not.toContain('waypoints');
  });

  it('a country to avoid that cannot be avoided is reported', async () => {
    const r = await calcRoute({ ...base, mode: 'fast', noCC: { IT: true } }, fakeRoutes());
    expect(r.best.route.avoidFail).toEqual(['IT']);
  });

  it('a saved route opens with the same stretches, detours and places', async () => {
    const R = analyse(
      fakeFeature(
        [
          [16.37, 48.2],
          [11.0, 47.0],
          [4.84, 45.76],
        ],
        { vignette: true, toll: [[70, 110]] },
      ),
      cfg(),
    );
    const at = R.items.find((it) => it.id === 'v_AT');
    if (!at) throw new Error('no vignette');
    const d = await detour(plan(R, { avoid: { v_AT: true } }), at, fakeRoutes());
    const p = plan(R, { avoid: { v_AT: true }, det: { v_AT: d }, days: '2' });
    const o = JSON.parse(
      JSON.stringify(packRoute(p, { from: wien, to: lyon, via: null }, (it) => it.id, null)),
    ) as ReturnType<typeof packRoute>;
    const u = unpackRoute(o);
    expect(u.from).toEqual(wien);
    expect(u.days).toBe('2');
    expect(u.route.items.map((it) => it.id)).toEqual(R.items.map((it) => it.id));
    const ud = u.det['v_AT'];
    expect(isDet(ud) && ud.v).toBe(2);
    expect(u.route.co[u.route.items[0].a]).toEqual([
      Math.round(R.co[R.items[0].a][0] * 1e5) / 1e5,
      Math.round(R.co[R.items[0].a][1] * 1e5) / 1e5,
    ]);
  });
});
