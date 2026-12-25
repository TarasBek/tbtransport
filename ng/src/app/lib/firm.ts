/* 🏢 Plain rules for a firm's data: when it is complete, what the UID check allows, parties on documents. */
import { type Party } from './docs.model';

export interface FirmPerson {
  company?: string;
  name?: string;
  phone?: string;
  vat?: string | null;
  vat_status?: string | null;
  admin?: boolean;
  firm?: {
    addr?: string;
    zip?: string;
    city?: string;
    country?: string;
    email?: string;
    gisa?: string;
    vies?: string;
  };
}

/** the country: from the UID's first two letters, else the firm's address */
export function ccOf(p: FirmPerson | null | undefined): string {
  const v = String(p?.vat ?? '')
    .slice(0, 2)
    .toUpperCase();
  return /^[A-Z]{2}$/.test(v) ? v : (p?.firm?.country ?? '');
}
export const firmReady = (p: FirmPerson | null | undefined): boolean =>
  !!(p && (p.company || p.name) && p.firm?.addr && p.firm?.city && p.firm?.country);

export function partyOf(p: FirmPerson): Party {
  const f = p.firm ?? {};
  return {
    company: p.company || '',
    name: p.name || '',
    phone: p.phone || '',
    vat: p.vat || '',
    email: f.email || '',
    addr: f.addr || '',
    zip: f.zip || '',
    city: f.city || '',
    country: f.country || ccOf(p),
    vies: f.vies || '',
    gisa: f.gisa || '',
  };
}

/** what the UID check allows to change now */
export function locks(p: FirmPerson): { vat: boolean; name: boolean; recheck: boolean } {
  const s = p.vat_status ?? '',
    adm = !!p.admin;
  return {
    /* a firm checked without a UID may add it later */
    vat: !adm && (/^(pending|blocked)$/.test(s) || (/^(ok|review)$/.test(s) && !!p.vat)),
    name: !adm && /^(pending|blocked)$/.test(s),
    /* a checked name can change, then it is checked again */
    recheck: !adm && /^(ok|review)$/.test(s),
  };
}

/** translation key of the first problem in what was typed, or null */
export function firmProblem(v: { country: string; iban: string; email: string }): string | null {
  if (v.country && !/^[A-Z]{2}$/.test(v.country)) return 'firm.err.country';
  if (v.iban && !/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(v.iban)) return 'firm.err.iban';
  if (v.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)) return 'firm.err.email';
  return null;
}

/** what is still missing for the loads exchange: translation keys */
export function firmMissing(
  v: Record<string, string>,
  driver: boolean,
  hasPolicyFile: boolean,
  today: string,
): string[] {
  const keys = ['company', 'addr', 'zip', 'city', 'country', 'email'].concat(
    driver ? ['vat', 'gisa', 'ins_company', 'ins_until'] : [],
  );
  const miss = keys.filter((k) => !v[k]).map((k) => 'firm.f.' + k);
  if (driver && !hasPolicyFile) miss.push('firm.miss.policy');
  if (driver && v['ins_until'] && v['ins_until'] < today) miss.push('firm.miss.insOld');
  return miss;
}

export const cleanVat = (v: string): string => v.toUpperCase().replace(/[^A-Z0-9+*]/g, '');
export const cleanIban = (v: string): string => v.replace(/\s+/g, '').toUpperCase();
