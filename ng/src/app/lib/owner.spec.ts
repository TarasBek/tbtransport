import { away, ideasText, latestBuild, onlineNow, pct, splitFirms } from './owner';

describe('owner screens', () => {
  it('shares, online and away', () => {
    const now = Date.parse('2026-12-26T10:00:00Z');
    expect(pct(1, 3)).toBe(33);
    expect(pct(1, 0)).toBe(0);
    expect(onlineNow({ email: '', active: '2026-12-26T09:50:00Z' }, now)).toBe(true);
    expect(onlineNow({ email: '', active: '2026-12-26T09:00:00Z' }, now)).toBe(false);
    expect(away({ email: '', active: '2026-12-10T09:00:00Z' }, now)).toBe(true);
    expect(away({ email: '' }, now)).toBe(true);
    expect(latestBuild([{ b: 50 }, { b: null }, { b: 57 }])).toBe(57);
  });

  it('firms waiting first, and the ideas text', () => {
    const f = splitFirms([
      { id: 'a', status: 'ok', loads: 0 },
      { id: 'b', status: 'review', loads: 0 },
    ]);
    expect(f.wait.map((x) => x.id)).toEqual(['b']);
    const t = ideasText(
      'Ideas:',
      [{ id: 1, text: 'Dark map', email: 'a@b', created_at: 'x', done: false, page: 'planer' }],
      () => 'today',
      (p) => p.toUpperCase(),
    );
    expect(t).toBe('Ideas:\n\n1) Dark map\n   — a@b, today, PLANER');
  });
});
