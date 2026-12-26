import { cadenceLabel, cadenceProblem, daysBetween, toCadences } from './cadence';

const L = toCadences([
  { id: 'a', data: { from: '2026-11-05', to: '2026-11-28' } },
  { id: 'b', data: { from: '2026-12-10' } },
  { id: 'bad', data: null },
]);
const TODAY = '2026-12-26';

test('newest first, broken rows are skipped, an open one has no end', () => {
  expect(L.map((c) => [c.id, c.to])).toEqual([
    ['b', ''],
    ['a', '2026-11-28'],
  ]);
});

test('two cadences never share a day', () => {
  const closed = L.filter((c) => c.to);
  expect(cadenceProblem({ from: '2026-11-28', to: '' }, closed, TODAY)).toBe('cad.err.overlap');
  expect(cadenceProblem({ from: '2026-11-29', to: '' }, closed, TODAY)).toBe('');
  expect(cadenceProblem({ from: '2026-11-01', to: '2026-11-04' }, closed, TODAY)).toBe('');
  expect(cadenceProblem({ from: '2026-10-01', to: '' }, closed, TODAY)).toBe('cad.err.overlap');
  /* only one can be open */
  expect(cadenceProblem({ from: '2026-12-20', to: '' }, L, TODAY)).toBe('cad.err.overlap');
});

test('wrong dates', () => {
  expect(cadenceProblem({ from: '', to: '' }, [], TODAY)).toBe('cad.err.from');
  expect(cadenceProblem({ from: '2026-12-20', to: '2026-12-19' }, [], TODAY)).toBe('cad.err.order');
  expect(cadenceProblem({ from: '2026-12-27', to: '' }, [], TODAY)).toBe('cad.err.future');
});

test('days count both ends, also over the change of the clocks; labels', () => {
  expect(daysBetween('2026-12-26', '2026-12-26')).toBe(1);
  expect(daysBetween('2026-10-20', '2026-10-30')).toBe(11);
  expect(cadenceLabel(L[1], 'now')).toBe('05.11. – 28.11.2026');
  expect(cadenceLabel(L[0], 'now')).toBe('10.12.2026 – now');
  expect(cadenceLabel({ from: '2025-12-20', to: '2026-01-10' }, '')).toBe(
    '20.12.2025 – 10.01.2026',
  );
});
