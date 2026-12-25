import { motionIcon, motionText, rowsOf } from './group-rows';

test('the text for standing and driving', () => {
  expect(motionText({ kind: 'stand' })).toEqual(['grp.mo.stand', {}]);
  expect(motionText({ kind: 'stand', minutes: 45 })).toEqual(['grp.mo.standMin', { m: 45 }]);
  expect(motionText({ kind: 'stand', minutes: 135 })).toEqual(['grp.mo.standHm', { h: 2, m: 15 }]);
  expect(motionText({ kind: 'road', kmh: 80 })).toEqual(['grp.mo.roadKmh', { n: 80 }]);
  expect(motionIcon(null)).toBe('');
});

test('rows: my WhatsApp and my distance are never shown to me', () => {
  const now = new Date().toISOString();
  const rows = rowsOf(
    {
      groups: [],
      cur: null,
      members: [{ user_id: 'me' }, { user_id: 'f' }],
      bans: [],
      wa: new Map([
        ['me', '1'],
        ['f', '2'],
      ]),
      locs: new Map([['f', { user_id: 'f', lat: 48.3, lng: 16.4, updated_at: now }]]),
      blind: false,
    },
    'me',
    [48.2, 16.4],
  );
  expect(rows.map((r) => [r.m.user_id, r.wa, r.km === null])).toEqual([
    ['me', null, true],
    ['f', '2', false],
  ]);
});
