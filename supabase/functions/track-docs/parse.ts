// What 17TRACK (api v2.4) answers → the few fields the app shows. Plain functions, tested in tests/unit/track.test.ts.

export interface State { st: string; text: string; at: string; carrier: string; delivered: string }
export type Refused = 'limit' | 'carrier' | 'number';

/** spaces and small letters come from copying; the rest must look like a tracking number */
export function cleanNum(v: unknown): string {
  const s = String(v ?? '').replace(/\s+/g, '').toUpperCase();
  return /^[A-Z0-9-]{5,50}$/.test(s) ? s : '';
}

const DHL_EXPRESS = 100001; // 17TRACK's code of the carrier

/** 17TRACK does not always recognise a DHL Express waybill (10 digits, the last one = the first nine mod 7); → its carrier code, or 0 */
export function guessCarrier(num: string): number {
  return /^\d{10}$/.test(num) && Number(num.slice(0, 9)) % 7 === Number(num[9]) ? DHL_EXPRESS : 0;
}

/** answer to /register: null – it is followed now («already registered» is fine too), otherwise why not */
export function refused(j: any): Refused | null {
  const bad = j?.data?.rejected?.[0]?.error?.code;
  if (j?.data?.accepted?.length || bad === -18019901) return null;
  const code = bad ?? j?.data?.errors?.[0]?.code ?? j?.code;
  if (code === -18019907 || code === -18019908) return 'limit';
  return code === -18019903 ? 'carrier' : 'number';
}

/** one parcel of /gettrackinfo */
export function stateOf(a: any): State {
  const t = a?.track_info ?? {}, e = t.latest_event ?? {}, st = String(t.latest_status?.status || 'NotFound'),
    at = String(e.time_iso || e.time_utc || '');
  return {
    st, at, text: String(e.description || '').slice(0, 200), carrier: String(t.tracking?.providers?.[0]?.provider?.name || ''),
    // the day at the place of delivery: time_iso carries its own time zone
    delivered: st === 'Delivered' ? (/^\d{4}-\d\d-\d\d/.test(at) ? at.slice(0, 10) : new Date().toISOString().slice(0, 10)) : '',
  };
}

export function addDays(iso: string, n: number): string {
  return new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
}
