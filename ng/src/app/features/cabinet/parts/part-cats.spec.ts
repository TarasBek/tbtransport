import { matches, partIcon } from './part-cats';

test('search: every word must be somewhere, case does not matter', () => {
  const p = { name: 'Bremsbeläge vorne', model: 'ATE 13.0460', shop: 'Autodoc' };
  expect(matches(p, 'ate autodoc', 'Гальма')).toBe(true);
  expect(matches(p, 'гальма', 'Гальма')).toBe(true);
  expect(matches(p, 'ate bosch', 'Гальма')).toBe(false);
  expect(matches(p, '   ', 'Гальма')).toBe(true);
});

test('an unknown category gets the box icon', () => {
  expect(partIcon('oil')).toBe('🛢');
  expect(partIcon('nope')).toBe('📦');
  expect(partIcon()).toBe('📦');
});
