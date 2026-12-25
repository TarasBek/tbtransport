/* Codes of a load as stored → translation keys. The codes stay as the database keeps them. */
import { type LoadStatus } from '../../lib/loads.model';

export const PACKS = ['euro', 'pallet', 'box', 'piece', 'other'] as const;
export const BODIES = ['any', 'van', 'tent', 'box', 'reefer'] as const;
export const REQS = [
  'direct',
  'lift',
  'exchange',
  'side',
  'nostack',
  'straps',
  'adr',
  'customs',
] as const;

export const packKey = (p?: string): string =>
  'loads.pack.' + ((PACKS as readonly string[]).includes(p ?? '') ? p : 'other');
export const bodyKey = (b?: string): string | null =>
  b && b !== 'any' && (BODIES as readonly string[]).includes(b) ? 'loads.body.' + b : null;
export const reqKey = (r: string): string | null =>
  (REQS as readonly string[]).includes(r) ? 'loads.req.' + r : null;

/** status → [translation key, colour class]; «taken» reads differently for a dispatcher */
export function statusTag(s: LoadStatus, logist: boolean): [string, string] {
  const T: Record<LoadStatus, [string, string]> = {
    open: ['loads.st.open', 'b'],
    taken: [logist ? 'loads.st.takenLg' : 'loads.st.taken', 'g'],
    onway: ['loads.st.onway', 'g'],
    loaded: ['loads.st.loaded', 'g'],
    delivered: ['loads.st.delivered', ''],
    declined: ['loads.st.declined', 'r'],
    cancelled: ['loads.st.cancelled', 'r'],
  };
  return T[s];
}
