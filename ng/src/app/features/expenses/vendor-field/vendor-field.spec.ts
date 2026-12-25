import { TestBed } from '@angular/core/testing';
import { Places } from '../../../core/places';
import { Geo } from '../../../platform/geo';
import { VendorField, type VendorPick } from './vendor-field';
import { nearCategories } from './near-categories';

test('«near me» lists petrol stations around and reports the chosen one with its position', async () => {
  const places = {
    nearby: vi.fn(async () => [{ name: 'OMV', address: 'Wien', pos: [48.2, 16.4], km: 0.4 }]),
    search: vi.fn(),
  };
  TestBed.configureTestingModule({
    providers: [
      { provide: Places, useValue: places },
      { provide: Geo, useValue: { position: async () => [48.21, 16.37] } },
    ],
  });
  const f = TestBed.createComponent(VendorField);
  f.componentRef.setInput('category', 'Diesel');
  const picks: VendorPick[] = [];
  f.componentInstance.picked.subscribe((p) => picks.push(p));
  await f.whenStable();
  const el = f.nativeElement as HTMLElement;
  el.querySelector<HTMLButtonElement>('tb-button button')?.click();
  await new Promise((r) => setTimeout(r, 0));
  await f.whenStable();
  expect(places.nearby).toHaveBeenCalledWith([48.21, 16.37], nearCategories('Diesel'), 'Diesel');
  el.querySelector<HTMLElement>('li')?.dispatchEvent(new Event('pointerdown'));
  expect(picks.pop()).toEqual({ vendor: 'OMV', vendorG: [48.2, 16.4] });
});
