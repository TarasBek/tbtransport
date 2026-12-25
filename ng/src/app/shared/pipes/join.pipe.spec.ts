import { JoinPipe } from './join.pipe';

test('join leaves out the empty parts', () => {
  expect(new JoinPipe().transform(['ATU', '', undefined, '12 €'], ' · ')).toBe('ATU · 12 €');
  expect(new JoinPipe().transform([])).toBe('');
});
