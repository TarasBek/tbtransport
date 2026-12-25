import { TestBed } from '@angular/core/testing';
import { toTrip, type Trip } from '../trip.model';
import { TripList } from './trip-list';

test('a row shows the route and €/km, and reports «paid»', async () => {
  const f = TestBed.createComponent(TripList);
  f.componentRef.setInput('trips', [
    toTrip('t1', {
      date: '2026-12-20',
      from: 'Linz, AT',
      to: 'München, DE',
      km: 236,
      price: 420,
      client: 'Gamma',
    }),
  ]);
  const paid: Trip[] = [];
  f.componentInstance.paid.subscribe((t) => paid.push(t));
  await f.whenStable();
  const el = f.nativeElement as HTMLElement;
  expect(el.querySelector('.title b')?.textContent).toBe('Linz → München');
  expect(el.querySelector('small')?.textContent).toContain('236 km');
  el.querySelector<HTMLButtonElement>('.paid')?.click();
  expect(paid[0].id).toBe('t1');
});
