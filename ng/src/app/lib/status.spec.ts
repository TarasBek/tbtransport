import { BLANK_STATUS, dayState, effective, nextMark, toStatus, type StatusState } from './status';
import { cleaned, missingAddl, unloaded } from './status-edit';
import { statusText } from './status-text';
import { simplify } from './status-routes';

const TD = '2026-12-25';
const s = (o: Partial<StatusState>): StatusState =>
  toStatus({ ...BLANK_STATUS, updated: '2026-12-20T10:00:00Z', ...o });
const trip = {
  kind: 'trip' as const,
  from: 'Linz, AT',
  to: 'München, DE',
  start: '2026-12-24',
  end: '2026-12-26',
  note: '',
  addl: 'no',
};

test('a trip of the plan running today wins over the manual status', () => {
  const e = effective(s({ status: 'free', currentLocation: 'Wien, AT', plan: [trip] }), TD);
  expect(e).toMatchObject({
    status: 'busy',
    auto: true,
    freeCity: 'München, DE',
    freeFrom: '2026-12-26',
  });
  expect(e.trip?.from).toBe('Linz, AT');
});

test('not available, a newer «free» entry, a finished trip, else the manual status', () => {
  expect(
    effective(
      s({
        plan: [{ kind: 'off', from: '', to: '', start: TD, end: '2026-12-27', note: 'Urlaub' }],
      }),
      TD,
    ),
  ).toMatchObject({ status: 'off', backFrom: '2026-12-28' });
  expect(effective(s({ days: { [TD]: 'off', '2026-12-26': 'off' } }), TD).backFrom).toBe(
    '2026-12-27',
  );
  expect(
    effective(s({ plan: [{ ...trip, start: '2026-12-21', end: '2026-12-22' }] }), TD),
  ).toMatchObject({ status: 'free', currentLocation: 'München, DE' });
  expect(effective(s({ status: 'soon', currentLocation: 'Graz, AT' }), TD)).toMatchObject({
    status: 'soon',
    auto: false,
  });
});

test('calendar strip and day marks', () => {
  const st = s({ plan: [trip] }),
    e = effective(st, TD);
  expect(dayState(st, '2026-12-24', e, TD)).toBe('busy');
  expect(dayState(st, '2026-12-27', e, TD)).toBe('free');
  expect(dayState({ ...st, days: { '2026-12-27': 'off' } }, '2026-12-27', e, TD)).toBe('off');
  expect([nextMark(undefined), nextMark('free'), nextMark('busy'), nextMark('off')]).toEqual([
    'free',
    'busy',
    'off',
    undefined,
  ]);
});

test('unloaded: free in the arrival town, trip done; saving needs «extra load» answered', () => {
  const st = unloaded(
    s({ status: 'busy', currentLocation: 'Linz, AT', freeCity: 'München, DE', plan: [trip] }),
    TD,
  );
  expect(st).toMatchObject({ status: 'free', currentLocation: 'München, DE' });
  expect(st.plan[0]).toMatchObject({ done: true, end: TD });
  expect(missingAddl(s({ status: 'busy', plan: [{ ...trip, addl: '' }] }), TD)).toEqual([
    '—',
    'Linz, AT → München, DE',
  ]);
  expect(
    cleaned(
      s({ days: { '2026-12-01': 'off', [TD]: 'busy' }, plan: [{ ...trip, from: '', to: '' }] }),
      TD,
    ),
  ).toMatchObject({ days: { [TD]: 'busy' }, plan: [] });
});

test('route simplify keeps the shape; the copy text', () => {
  const line: [number, number][] = [
    [48, 16],
    [48.001, 16.5],
    [48, 17],
  ];
  expect(simplify(line, 1)).toEqual([
    [48, 16],
    [48, 17],
  ]);
  const txt = statusText(
    s({
      status: 'free',
      currentLocation: 'Wien, AT',
      phone: '+43 676',
      vehicle: { ...BLANK_STATUS.vehicle, model: 'Fiat Doblo', payload: '960' },
    }),
    'en',
    'https://x/?s=1',
    TD,
  );
  expect(txt.split('\n')).toEqual([
    '🟢 Available – looking for a load',
    '📍 Wien, AT – available now',
    '🚐 Fiat Doblo · Payload 960 kg',
    '📞 +43 676 (WhatsApp)',
    '🔗 Status & schedule: https://x/?s=1',
  ]);
});
