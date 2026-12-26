import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Cadences, periodFilter } from './cadences';
import { DemoDocs } from './demo';
import { DocsStore } from './docs-store';

const ROWS = [
  { id: 1, date: '2026-12-20' },
  { id: 2, date: '2026-12-01' },
  { id: 3, date: '2026-11-10' },
];

test('the filter follows the open cadence until the user picks something', async () => {
  TestBed.configureTestingModule({ providers: [{ provide: DocsStore, useClass: DemoDocs }] });
  const c = TestBed.inject(Cadences),
    f = TestBed.runInInjectionContext(() => periodFilter(signal(ROWS)));
  const ids = (): number[] => f.shown().map((x) => x.id);
  expect(ids()).toEqual([1, 2, 3]);

  expect(await c.save({ from: '2026-12-10', to: '' })).toBe('');
  expect(ids()).toEqual([1]);
  expect(await c.save({ from: '2026-12-15', to: '' })).toBe('cad.err.overlap');

  f.set('2026-11');
  expect(ids()).toEqual([3]);
  f.set('');
  expect(ids()).toEqual([1, 2, 3]);

  /* finished and picked by hand; when it is deleted, everything is shown again */
  const open = c.open();
  if (!open) throw new Error('no open cadence');
  await c.save({ from: '2026-12-01', to: '2026-12-10' }, open.id);
  expect(c.open()).toBeNull();
  f.set('k:' + open.id);
  expect(ids()).toEqual([2]);
  await c.remove(open.id);
  expect(ids()).toEqual([1, 2, 3]);
});
