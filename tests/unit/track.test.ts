/* What 17TRACK answers about a parcel → what the app shows (supabase/functions/track-docs). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, cleanNum, guessCarrier, refused, stateOf } from '../../supabase/functions/track-docs/parse.ts';

test('a tracking number: spaces and small letters are fine, other things are not', () => {
  assert.equal(cleanNum(' 12 3456 7890 '), '1234567890');
  assert.equal(cleanNum('rr123456785at'), 'RR123456785AT');
  assert.equal(cleanNum('https://x.y'), '');
  assert.equal(cleanNum(undefined), '');
});

test('a DHL Express waybill is known by its check digit', () => {
  assert.equal(guessCarrier('1234567891'), 100001);
  assert.equal(guessCarrier('1234567890'), 0);
  assert.equal(guessCarrier('RR123456785AT'), 0);
});

test('registering: already known is fine; quota, carrier and wrong number are told apart', () => {
  const no = (code: number) => ({ code: 0, data: { accepted: [], rejected: [{ number: '1', error: { code } }] } });
  assert.equal(refused({ code: 0, data: { accepted: [{ number: '1' }], rejected: [] } }), null);
  assert.equal(refused(no(-18019901)), null);
  assert.equal(refused(no(-18019908)), 'limit');
  assert.equal(refused(no(-18019903)), 'carrier');
  assert.equal(refused(no(-1)), 'number');
});

test('delivered: the day at the place of delivery', () => {
  const a = {
    number: '1',
    track_info: {
      latest_status: { status: 'Delivered' },
      latest_event: { time_iso: '2026-12-31T00:30:00+01:00', time_utc: '2026-12-30T23:30:00Z', description: 'Signed' },
      tracking: { providers: [{ provider: { name: 'DHL Express' } }] },
    },
  };
  assert.deepEqual(stateOf(a), { st: 'Delivered', at: '2026-12-31T00:30:00+01:00', text: 'Signed', carrier: 'DHL Express', delivered: '2026-12-31' });
  assert.equal(stateOf({ number: '1' }).st, 'NotFound');
  assert.equal(stateOf({ track_info: { latest_status: { status: 'InTransit' } } }).delivered, '');
  assert.equal(addDays('2026-12-30', 7), '2027-01-06');
});
