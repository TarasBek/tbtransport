import { TestBed } from '@angular/core/testing';
import { APP_CONFIG } from './config';
import { MapyApi } from './mapy-api';

const setup = (mapyKey: string) => {
  TestBed.configureTestingModule({
    providers: [{ provide: APP_CONFIG, useValue: { mapyKey } }],
  });
  return TestBed.inject(MapyApi);
};
const line = {
  coordinates: [
    [1, 44],
    [2, 45],
  ],
};
const answer = (geometry: unknown) =>
  vi.fn(async () => Response.json({ length: 786_200, duration: 31_920, geometry }));

describe('Mapy.com routing', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('asks for the toll-free road through the stop and reads km, minutes and the line', async () => {
    const f = answer({ type: 'Feature', geometry: line });
    vi.stubGlobal('fetch', f);
    const r = await setup('k').road([
      [44, 1],
      [44.5, 1.5],
      [45, 2],
    ]);
    const q = new URL((f.mock.calls as unknown as [string][])[0][0]).searchParams;
    expect(q.get('start')).toBe('1,44');
    expect(q.get('waypoints')).toBe('1.5,44.5');
    expect(q.get('avoidToll')).toBe('true');
    expect(r).toEqual({
      km: 786.2,
      min: 532,
      co: [
        [44, 1],
        [45, 2],
      ],
    });
  });

  it('reads a bare line too, and does nothing without a key', async () => {
    vi.stubGlobal('fetch', answer(line));
    const pts: [number, number][] = [
      [44, 1],
      [45, 2],
    ];
    expect((await setup('k').road(pts))?.co).toHaveLength(2);
    TestBed.resetTestingModule();
    expect(await setup('').road(pts)).toBeNull();
  });
});
