import { changedParts, loadParts, statusParts } from './changes';
import { type Load } from './loads.model';
import { toStatus } from './status';

const load = (o: Partial<Load>): Load => ({ id: 'l1', status: 'taken', ...o }) as Load;

test('status: only the part the driver changed is marked', () => {
  const a = statusParts(toStatus({ currentLocation: 'Wien, AT', updated: '1' }));
  const same = statusParts(toStatus({ currentLocation: 'Wien, AT', updated: '2', routes: {} }));
  expect(changedParts(a, same)).toEqual([]);
  const b = toStatus({ currentLocation: 'Graz, AT', plan: [{ kind: 'free' }] as never });
  expect(changedParts(a, statusParts(b))).toEqual(['now', 'plan']);
  expect(changedParts(undefined, a)).toEqual([]);
});

test('load: a step, an offer and a CMR count, the moving van does not', () => {
  const a = loadParts(load({ pos_lat: 1, bids: [] }));
  expect(changedParts(a, loadParts(load({ pos_lat: 2 })))).toEqual([]);
  const b = load({ status: 'delivered', pod: [{ url: 'x' }], bids: [{ driver: 'd', price: 9 }] });
  expect(changedParts(a, loadParts(b))).toEqual(['status', 'bids', 'pod']);
});
