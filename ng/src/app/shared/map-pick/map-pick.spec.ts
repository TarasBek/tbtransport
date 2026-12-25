import { TestBed } from '@angular/core/testing';
import { Places } from '../../core/places';
import { MapPick, type MapPoint } from './map-pick';

test('the point under the pin gets its address and a place there can be chosen', async () => {
  const places = {
    reverse: vi.fn(async () => 'Laaer-Berg-Straße 47, 1100 Wien, AT'),
    around: vi.fn(async () => [{ name: 'OMV', address: 'Wien', pos: [48.17, 16.39], km: 0.01 }]),
    geocode: vi.fn(),
  };
  TestBed.configureTestingModule({ providers: [{ provide: Places, useValue: places }] });
  const f = TestBed.createComponent(MapPick);
  f.componentRef.setInput('start', [48.17, 16.39]);
  const got: MapPoint[] = [];
  f.componentInstance.picked.subscribe((p) => got.push(p));
  await f.whenStable();
  await new Promise((r) => setTimeout(r, 600));
  await f.whenStable();
  const el = f.nativeElement as HTMLElement;
  expect(el.querySelector('.addr')?.textContent).toContain('Laaer-Berg-Straße 47');
  el.querySelector<HTMLButtonElement>('.pois button')?.click();
  await f.whenStable();
  Array.from(el.querySelectorAll<HTMLButtonElement>('.btns button'))[1].click();
  expect(got[0]).toEqual({ name: 'OMV, Wien', pos: [48.17, 16.39] });
});
