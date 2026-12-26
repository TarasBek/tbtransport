/* 🔔 What the driver changed since the dispatcher last looked: each part of a status or a load as a short fingerprint.
   Only what a person changes counts, not what moves by itself (the van's position, the time). */
import { type Load } from './loads.model';
import { type StatusState } from './status';

/** part → fingerprint */
export type Marks = Record<string, string>;

const SEED = 5381,
  FACTOR = 33,
  BASE = 36;
function print(...v: unknown[]): string {
  const s = JSON.stringify(v);
  let h = SEED;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, FACTOR) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(BASE);
}

export const statusParts = (s: StatusState): Marks => ({
  now: print(
    [s.status, s.currentLocation, s.freeCity, s.freeFrom, s.freeTime],
    [s.departDate, s.departTime, s.note, s.addl, s.addlCap],
  ),
  plan: print(s.plan, s.days),
  vehicle: print(s.vehicle, s.photos),
  contact: print(s.name, s.company, s.phone, s.firm, s.speaks, s.liveUrl),
});

export const loadParts = (l: Load): Marks => ({
  status: print(l.status),
  bids: print((l.bids ?? []).map((b) => b.driver + ':' + b.price).sort()),
  order: print(!!l.order_ok_at),
  at: print(!!l.at_from, !!l.at_to),
  pod: print((l.pod ?? []).map((p) => p.url)),
  inv: print(l.inv?.no, l.inv?.total),
  paid: print(!!l.paid_at),
});

/** the parts that differ (nothing to compare with = nothing changed) */
export const changedParts = (before: Marks | undefined, now: Marks): string[] =>
  before ? Object.keys(now).filter((k) => k in before && before[k] !== now[k]) : [];
