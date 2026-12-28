import { type LatLng } from '../km';
import { type CalcIn } from './calc';
import { calcRoute } from './choose';
import { fakeFeature } from './fake-route.spec-util';
import { type MapyRoad, mapyRoute } from './mapy';
import { DEFAULT_CFG, type Place, type TtRouteArgs } from './model';
import { analyse } from './analyse';

const A: LatLng = [44, 1],
  B: LatLng = [45.76, 4.84];
const place = (g: LatLng): Place => ({ label: 'x', g, cc: 'FR' });
const line = (bend: number): LatLng[] =>
  Array.from({ length: 601 }, (_, i) => {
    const t = i / 600;
    return [A[0] + (B[0] - A[0]) * t + bend * Math.sin(Math.PI * t), A[1] + (B[1] - A[1]) * t];
  });
const x = (road: MapyRoad | null): CalcIn => ({
  from: place(A),
  to: place(B),
  via: null,
  mode: 'auto',
  days: '',
  noCC: {},
  cfg: structuredClone(DEFAULT_CFG),
  now: new Date(2026, 1, 10),
  fr: null,
  mapy: async () => road,
});
/** TomTom: 900 km / 535 min with tolls, 780 km / 545 min without */
const tomtom = async (a: TtRouteArgs) => {
  const f = fakeFeature(a.locations, { toll: a.avoid ? [] : [[0, 60]], n: 600 });
  f.properties.summary = a.avoid
    ? { lengthInMeters: 780_000, travelTimeInSeconds: 545 * 60 }
    : { lengthInMeters: 900_000, travelTimeInSeconds: 535 * 60 };
  return [f];
};

describe('planner: the Mapy.com road', () => {
  it('wins over a toll-free road that is about as good, and stays in the list', async () => {
    const r = await calcRoute(x({ co: line(0.5), km: 786, min: 548 }), tomtom);
    expect(r.best.route.mapy).toBe(true);
    expect(Math.round(r.best.km)).toBe(786);
    expect(r.best.toll).toBe(0);
    expect(r.best.route.countries.map((c) => c.cc)).toEqual(['FR']);
  });

  it('does not win when it is much worse, but is still shown', async () => {
    const r = await calcRoute(x({ co: line(0.5), km: 980, min: 700 }), tomtom);
    expect(r.best.route.mapy).toBeUndefined();
    expect(r.options.some((o) => o.route.mapy)).toBe(true);
  });

  it('no answer from Mapy.com: TomTom alone, and the driver is told', async () => {
    const down = { ...x(null), mapy: () => Promise.reject(new Error('mapy_500')) };
    const r = await calcRoute(down, tomtom);
    expect(Math.round(r.best.km)).toBe(780);
    expect(r.partial).toBe(true);
    expect((await calcRoute(x(null), tomtom)).partial).toBe(false);
  });

  it('a paid stretch it shares with a TomTom road is not hidden', () => {
    const R = analyse(
      fakeFeature(
        [
          [A[1], A[0]],
          [B[1], B[0]],
        ],
        { toll: [[100, 300]], n: 600 },
      ),
      structuredClone(DEFAULT_CFG),
    );
    const same = mapyRoute({ co: line(0), km: R.km, min: 500 }, [R]);
    expect(same.items).toHaveLength(1);
    expect(Math.round(same.items[0].km)).toBe(Math.round(R.items[0].km));
    expect(mapyRoute({ co: line(0.5), km: R.km, min: 500 }, [R]).items).toHaveLength(0);
  });
});
