import { etaOf, inFilter, periodStart, tasksOf } from './logist';
import { type Load } from './loads.model';

const L = (o: Partial<Load>): Load => ({
  id: 'a',
  status: 'open',
  from_label: 'Wien',
  to_label: 'Graz',
  from_lat: 48.2,
  from_lng: 16.37,
  to_lat: 47.07,
  to_lng: 15.44,
  load_date: '2026-12-28',
  created_at: '2026-12-20',
  ...o,
});

test('filters of the dispatcher list', () => {
  expect(inFilter('act', L({ status: 'onway' }))).toBe(true);
  expect(inFilter('done', L({ status: 'delivered' }))).toBe(true);
  expect(inFilter('open', L({ status: 'taken' }))).toBe(false);
});

test('what needs attention', () => {
  const T = tasksOf(
    [
      L({ bids: [{ driver: 'd', price: 1 }] }),
      L({ id: 'b', status: 'taken' }),
      L({ id: 'c', status: 'delivered', inv: { no: '1', total: 100, due: '2026-12-01' } }),
    ],
    '2026-12-25',
    (id) => (id === 'b' ? 2 : 0),
    (t) => t,
  );
  expect(T.map((t) => t[1])).toEqual([
    'lg.task.choose',
    'lg.task.order',
    'lg.task.msgs',
    'lg.task.cmr',
    'lg.task.invLate',
  ]);
});

test('eta and periods', () => {
  expect(etaOf(L({}))).toBeNull();
  const e = etaOf(L({ status: 'taken', pos_lat: 48.2, pos_lng: 16.37, pos_at: 'x' }));
  expect(e?.[0]).toBe(0);
  expect(periodStart('q', new Date(2026, 10, 15)).getMonth()).toBe(9);
});
