import { type LatLng } from '../km';
import { bestStops, measured, rangeKm, type Station, stationsOf } from './fuel';

/* 500 km straight east along 45° N; 7 l / 100 km */
const LON_KM = 111.32 * Math.cos(Math.PI / 4);
const at = (km: number, off = 0): LatLng => [45 + off / 111.32, km / LON_KM];
const line = measured(Array.from({ length: 2001 }, (_, i) => at(i / 4)));
const st = (km: number, p: number, off = 0, name = ''): Station => ({
  cc: 'FR',
  g: at(km, off),
  p,
  name,
  town: '',
});

describe('filling up on the way', () => {
  it('measures the road although it keeps few points', () => {
    expect(line.pts.length).toBeLessThanOrEqual(601);
    expect(line.km[line.km.length - 1]).toBeCloseTo(500, 0);
    expect(rangeKm({ l: 40, size: 60 }, 7)).toBeCloseTo(500);
    expect(rangeKm({ l: 3, size: 60 }, 7)).toBe(0);
  });

  it('the cheapest within reach first, what it saves and how much fits in', () => {
    const r = bestStops(line, [st(50, 1.9), st(100, 1.6), st(400, 1.2)], { l: 26, size: 60 }, 7);
    expect(r.n).toBe(2);
    expect(r.avg).toBeCloseTo(1.75);
    expect(r.stops[0].km).toBeCloseTo(100, 0);
    expect(r.stops[0].fill).toBeCloseTo(41, 0);
    expect(r.stops[0].gain).toBeCloseTo(6.15, 0);
  });

  it('a long way off the road eats the saving; further than 5 km is left out', () => {
    const r = bestStops(
      line,
      [st(100, 1.6, 0, 'road'), st(150, 1.59, 4.8, 'far'), st(200, 1, 7, 'too far')],
      { l: 60, size: 60 },
      7,
    );
    expect(r.stops.map((s) => s.name)).toEqual(['road', 'far']);
    expect(r.stops[1].detour).toBeCloseTo(12.5, 0);
  });

  it('two stations next to each other are one place; nothing in reach = empty', () => {
    const two = [st(100, 1.6), st(103, 1.61), st(300, 1.7)];
    expect(bestStops(line, two, { l: 60, size: 60 }, 7).stops).toHaveLength(2);
    expect(bestStops(line, two, { l: 5, size: 60 }, 7)).toEqual({ stops: [], avg: 0, n: 0 });
  });

  it('prices older than two weeks do not count', () => {
    const now = Date.parse('2026-12-27');
    const raw = (d: string) => ['FR', 45, 1, 1.5, 'A', 'B', d] as const;
    expect(
      stationsOf([[...raw('2026-12-20')], [...raw('2026-11-01')], [...raw('')]], now),
    ).toHaveLength(2);
  });
});
