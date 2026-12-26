import { freshNews, type News } from './news';

const list: News[] = [
  { id: '2026-12-30a', items: ['c'] },
  { id: '2026-12-30b', logist: true, items: ['l'] },
  { id: '2026-12-28a', items: ['b'] },
];

test('only what was not seen, for the role', () => {
  expect(freshNews(list, null, false).map((n) => n.id)).toEqual(['2026-12-30a', '2026-12-28a']);
  expect(freshNews(list, '2026-12-28a', false).map((n) => n.id)).toEqual(['2026-12-30a']);
  expect(freshNews(list, '2026-12-30a', false)).toEqual([]);
  expect(freshNews(list, '2026-12-24b', false)).toHaveLength(
    2,
  ); /* an id of the old app: older than all */
  expect(freshNews(list, '2026-12-28a', true).map((n) => n.id)).toEqual(['2026-12-30b']);
});
