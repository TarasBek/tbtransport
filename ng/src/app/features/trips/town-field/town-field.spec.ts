import { TestBed } from '@angular/core/testing';
import { Cities } from '../../../core/cities';
import { Places } from '../../../core/places';
import { parseCities } from '../../../lib/cities';
import { TownField, type TownPick } from './town-field';

test('towns from the list, and towns of a postal code from TomTom', async () => {
  const places = {
    postal: vi.fn(async () => [
      { street: '', number: false, postal: '1100', town: 'Wien', cc: 'AT', pos: [48.17, 16.38] },
    ]),
  };
  TestBed.configureTestingModule({ providers: [{ provide: Places, useValue: places }] });
  TestBed.inject(Cities).list.set(parseCities('Linz|AT|ap3.7fx\nLienz|AT|anp.79r'));
  const f = TestBed.createComponent(TownField);
  f.componentRef.setInput('label', 'From');
  const got: TownPick[] = [];
  f.componentInstance.changed.subscribe((p) => got.push(p));
  await f.whenStable();
  const el = f.nativeElement as HTMLElement,
    box = el.querySelector('input') as HTMLInputElement;
  box.value = 'Lin';
  box.dispatchEvent(new Event('input'));
  await f.whenStable();
  el.querySelector('li')?.dispatchEvent(new Event('pointerdown'));
  expect(got.pop()).toEqual({ c: 'Linz, AT', g: null });
  box.value = '1100';
  box.dispatchEvent(new Event('input'));
  await new Promise((r) => setTimeout(r, 400));
  await f.whenStable();
  el.querySelector('li')?.dispatchEvent(new Event('pointerdown'));
  expect(got.pop()).toEqual({ c: 'Wien, AT', g: [48.17, 16.38] });
});
