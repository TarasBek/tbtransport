import { ago, codeFrom, motion, nextOwner, ordered, type Loc } from './convoy';

const NOW = Date.parse('2026-12-25T12:00:00Z');
const at = (min: number): string => new Date(NOW - min * 60_000).toISOString();
const loc = (o: Partial<Loc>): Loc => ({ user_id: 'u', lat: 48, lng: 16, updated_at: at(1), ...o });

test('how long ago', () => {
  expect(ago(at(1), NOW)).toEqual([0, 'now']);
  expect(ago(at(25), NOW)).toEqual([25, 'min']);
  expect(ago(at(150), NOW)).toEqual([3, 'h']);
  expect(ago(at(3000), NOW)).toEqual([2, 'd']);
});

test('standing or driving: the choice first, then the GPS', () => {
  expect(motion(loc({ open_until: at(-60), speed: 30 }), NOW).kind).toBe('stand');
  expect(motion(loc({ road_until: at(-60) }), NOW).kind).toBe('road');
  expect(motion(loc({ speed: 25 }), NOW)).toEqual({ kind: 'road', kmh: 90 });
  expect(motion(loc({ updated_at: at(120) }), NOW).kind).toBe('unknown');
  expect(motion(loc({ updated_at: at(1), still_since: at(45) }), NOW)).toEqual({
    kind: 'stand',
    minutes: 45,
  });
});

test('me first, then by distance', () => {
  const rows = [
    { id: 'far', mine: false, l: loc({ lat: 52, lng: 13 }) },
    { id: 'none', mine: false },
    { id: 'near', mine: false, l: loc({ lat: 48.1, lng: 16.3 }) },
    { id: 'me', mine: true },
  ];
  expect(ordered(rows, [48.2, 16.37]).map((r) => r.id)).toEqual(['me', 'near', 'far', 'none']);
});

test('the code from a pasted invitation', () => {
  expect(codeFrom('ab12cd')).toBe('AB12CD');
  expect(codeFrom('Join … https://x/#7FXY2A\n`7FXY2A`')).toBe('7FXY2A');
});

test('who takes the group over', () => {
  const m = [
    { user_id: 'me', joined_at: '2026-01-01' },
    { user_id: 'b', joined_at: '2026-03-01' },
    { user_id: 'a', joined_at: '2026-02-01' },
  ];
  expect(nextOwner(m, 'me')?.user_id).toBe('a');
  expect(nextOwner([m[0]], 'me')).toBeNull();
});
