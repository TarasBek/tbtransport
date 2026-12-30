import { TestBed } from '@angular/core/testing';
import { DocsStore } from '../../core/docs-store';
import { DemoDocs } from '../../core/demo';
import { Routing } from '../../core/routing';
import { TripsPage } from './trips.page';

const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const type = (el: HTMLElement, f: string, v: string): void => {
  const i = el.querySelector<HTMLInputElement>(`[data-f=${f}]`);
  if (!i) throw new Error('no field ' + f);
  i.value = v;
  i.dispatchEvent(new Event('input'));
};
const press = (el: HTMLElement, text: string): void =>
  Array.from(el.querySelectorAll<HTMLButtonElement>('button'))
    .find((b) => b.textContent?.includes(text))
    ?.click();

async function open(): Promise<{ el: HTMLElement; stable: () => Promise<void> }> {
  TestBed.configureTestingModule({
    providers: [
      { provide: DocsStore, useClass: DemoDocs },
      { provide: Routing, useValue: { route: async () => ({ km: 236, min: 150, legs: [236] }) } },
    ],
  });
  const f = TestBed.createComponent(TripsPage);
  await f.whenStable();
  return { el: f.nativeElement as HTMLElement, stable: () => f.whenStable() };
}

test('a new trip: km from TomTom, saved, and a new client is offered for the logists list', async () => {
  const { el, stable } = await open();
  expect(el.querySelectorAll('tb-list-row').length).toBe(2);
  type(el, 'from', 'Linz, AT');
  type(el, 'to', 'München, DE');
  type(el, 'price', '420');
  type(el, 'client', 'Neu GmbH');
  await new Promise((r) =>
    setTimeout(r, 900),
  ); /* the form waits for a pause in typing before asking TomTom */
  await stable();
  expect(el.querySelector<HTMLInputElement>('[data-f=km]')?.value).toBe('236');
  press(el, 'trips.form.add');
  await settle();
  await stable();
  expect(el.querySelectorAll('tb-list-row').length).toBe(3);
  expect(el.querySelector('.offer')?.textContent).toContain('trips.logists.offer');
});

test('«paid» switches with one tap; the unpaid sum follows', async () => {
  const { el, stable } = await open();
  expect(el.querySelector('.unpaid')).toBeTruthy();
  el.querySelector<HTMLButtonElement>('.paid:not(.yes)')?.click();
  await settle();
  await stable();
  expect(el.querySelector('.unpaid')).toBeNull();
});

test('a logist is added by hand: from the panel, and from the form straight into the trip', async () => {
  const { el, stable } = await open();
  const add = async (name: string): Promise<void> => {
    await stable();
    type(el, 'newLogist', name);
    press(el.querySelector('tb-logist-add') as HTMLElement, 'trips.logists.add');
    await settle();
    await stable();
  };
  press(el, 'trips.logists.title');
  await add('Neu GmbH');
  expect(el.querySelector('tb-buyer-fields')).toBeTruthy(); /* its details come next */
  press(el.querySelector('tb-sheet') as HTMLElement, 'common.cancel');
  await add('neu gmbh');
  press(el.querySelector('tb-sheet') as HTMLElement, 'common.cancel');
  await stable();
  expect(el.querySelectorAll('.lrow').length).toBe(2);
  el.querySelector<HTMLElement>('.veil')?.click();
  await stable();

  const list = el.querySelector('.client select') as HTMLSelectElement;
  list.selectedIndex = list.options.length - 1;
  list.dispatchEvent(new Event('change'));
  await add('Alfa Sped');
  expect(el.querySelector('tb-sheet')).toBeNull();
  expect(el.querySelector<HTMLInputElement>('[data-f=client]')?.value).toBe('Alfa Sped');
});
