import { routeTolls, tollKey } from './load-tolls';

describe('tolls of a load route', () => {
  it('counts toll roads that are not vignette roads, by country', () => {
    const coords: [number, number][] = [
      [5.0, 45.0],
      [5.1, 45.0],
      [5.2, 45.0],
      [14.0, 47.0],
      [14.1, 47.0],
    ];
    const r = routeTolls({
      geometry: { coordinates: coords },
      properties: {
        summary: { lengthInMeters: 123456 },
        sections: {
          country: [
            { startPointIndex: 0, endPointIndex: 3, countryCodeISO2: 'FR' },
            { startPointIndex: 3, endPointIndex: 4, countryCodeISO2: 'AT' },
          ],
          tollRoad: [{ startPointIndex: 0, endPointIndex: 4 }],
          tollVignette: [{ startPointIndex: 3, endPointIndex: 4, countryCodeISO2: 'AT' }],
        },
      },
    });
    expect(r.km).toBe(123);
    expect(Object.keys(r.by)).toEqual(['FR']);
    expect(r.vig).toEqual(['AT']);
    expect(r.toll).toBeGreaterThan(0);
    expect(tollKey({ id: 'x', from_lat: 1, to_lat: 2 })).toBe('x:1,2');
  });
});
