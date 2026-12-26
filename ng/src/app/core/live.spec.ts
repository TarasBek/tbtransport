import { TestBed } from '@angular/core/testing';
import { Live, statusTopic } from './live';
import { SUPABASE } from './supabase';

function setup(): { live: Live; fire: () => void; sb: Record<string, ReturnType<typeof vi.fn>> } {
  let heard = (): void => undefined;
  const ch = {
    topic: 'realtime:t',
    on: vi.fn((_t: string, _f: unknown, cb: () => void) => ((heard = cb), ch)),
    subscribe: vi.fn(() => ch),
    httpSend: vi.fn(() => Promise.reject(new Error('offline'))),
  };
  const sb = { channel: vi.fn(() => ch), removeChannel: vi.fn(), getChannels: vi.fn(() => []) };
  TestBed.configureTestingModule({ providers: [{ provide: SUPABASE, useValue: sb }] });
  return { live: TestBed.inject(Live), fire: () => heard(), sb };
}

test('two screens share one connection; it closes with the last one', () => {
  const { live, fire, sb } = setup(),
    a = vi.fn(),
    b = vi.fn();
  const offA = live.listen(['t'], a),
    offB = live.listen(['t'], b);
  fire();
  expect([a.mock.calls.length, b.mock.calls.length]).toEqual([1, 1]);
  expect(sb['channel']).toHaveBeenCalledTimes(1);
  offA();
  expect(sb['removeChannel']).not.toHaveBeenCalled();
  offB();
  expect(sb['removeChannel']).toHaveBeenCalledTimes(1);
});

test('a signal that cannot be sent disturbs nobody', async () => {
  await expect(setup().live.ping('t')).resolves.toBeUndefined();
  expect(statusTopic('code', 'u1')).toBe('tb-status-code');
  expect(statusTopic(null, 'u1')).toBe('tb-status-u1');
});
