/* 🚐 The driver's status (Supabase table `status`, one JSON per user – the same JSON the old status page keeps):
   what the logists see now, the days ahead, the text to copy. Plain functions (no Angular). */
import { type LatLng } from './km';
import { isoDate } from './dates';

export type Kind = 'trip' | 'free' | 'off';
export interface PlanItem {
  kind: Kind;
  from: string;
  to: string;
  start: string;
  end: string;
  startTime?: string;
  endTime?: string;
  note: string;
  done?: boolean;
  addl?: string;
  cap?: string;
}
export interface Vehicle {
  model: string;
  payload: string;
  length: string;
  width: string;
  height: string;
  between: string;
  volume: string;
  pallets: string;
  rearW: string;
  rearH: string;
  sideW: string;
  sideH: string;
  sill: string;
  equipment: string;
}
export interface Firm {
  name: string;
  addr: string;
  uid: string;
  cmr: string;
  other: string;
}
export interface RouteLine {
  p: LatLng[];
  km: number;
  min: number;
}
export type Light = 'free' | 'soon' | 'busy';
export type DayMark = 'free' | 'busy' | 'off';
export interface StatusState {
  name: string;
  company: string;
  status: Light;
  currentLocation: string;
  freeCity: string;
  freeFrom: string;
  freeTime: string;
  departDate: string;
  departTime: string;
  note: string;
  liveUrl: string;
  publicUrl?: string;
  plan: PlanItem[];
  vehicle: Vehicle;
  phone: string;
  updated: string;
  firm: Firm;
  photos: string[];
  addl: string;
  addlCap: string;
  speaks: string[];
  days: Record<string, DayMark>;
  routes: Record<string, RouteLine>;
}

export const BLANK_VEHICLE: Vehicle = {
  model: '',
  payload: '',
  length: '',
  width: '',
  height: '',
  between: '',
  volume: '',
  pallets: '',
  rearW: '',
  rearH: '',
  sideW: '',
  sideH: '',
  sill: '',
  equipment: '',
};
export const BLANK_STATUS: StatusState = {
  name: '',
  company: '',
  status: 'free',
  currentLocation: '',
  freeCity: '',
  freeFrom: '',
  freeTime: '',
  departDate: '',
  departTime: '',
  note: '',
  liveUrl: '',
  plan: [],
  vehicle: BLANK_VEHICLE,
  phone: '',
  updated: '',
  firm: { name: '', addr: '', uid: '', cmr: '', other: '' },
  photos: [],
  addl: '',
  addlCap: '',
  speaks: [],
  days: {},
  routes: {},
};

/** a stored status (old ones miss fields) → a full one */
export function toStatus(raw: unknown): StatusState {
  const s = (raw ?? {}) as Partial<StatusState>;
  return {
    ...BLANK_STATUS,
    ...s,
    vehicle: { ...BLANK_VEHICLE, ...(s.vehicle ?? {}) },
    firm: { ...BLANK_STATUS.firm, ...(s.firm ?? {}) },
    plan: ((s.plan ?? []) as Partial<PlanItem>[]).map(
      (p) => ({ kind: 'trip', from: '', to: '', start: '', end: '', note: '', ...p }) as PlanItem,
    ),
    photos: s.photos ?? [],
    speaks: s.speaks ?? [],
    days: s.days ?? {},
    routes: s.routes ?? {},
  };
}

export function addDays(day: string, n: number): string {
  const x = new Date(day + 'T12:00:00');
  x.setDate(x.getDate() + n);
  return isoDate(x);
}

const dtOf = (date: string, time: string | undefined, def: string): Date | null =>
  date ? new Date(date + 'T' + (time || def) + ':00') : null;

export interface Trip {
  from: string;
  to: string;
  startDT: Date | null;
  endDT: Date | null;
}
export interface Effective {
  status: Light | 'off';
  auto: boolean;
  trip?: Trip | null;
  currentLocation?: string;
  freeCity?: string;
  freeFrom?: string;
  freeTime?: string;
  addl?: string;
  cap?: string;
  backFrom?: string;
  note?: string;
}

const tripsOf = (s: StatusState): PlanItem[] =>
  s.plan.filter((p) => p.kind === 'trip' && p.start).map((p) => ({ ...p, end: p.end || p.start }));

/** a trip of the plan running today wins; then «not available»; then a newer plan entry; else what was saved by hand */
export function effective(s: StatusState, td: string): Effective {
  return activeTrip(s, td) ?? offToday(s, td) ?? fromPlan(s, td) ?? manual(s);
}

function activeTrip(s: StatusState, td: string): Effective | null {
  const trips = tripsOf(s),
    act = trips.find((p) => !p.done && p.start <= td && p.end >= td);
  if (!act) return null;
  let last = act;
  for (const p of trips)
    if (!p.done && p.start > last.start && p.start <= addDays(last.end, 1)) last = p;
  return {
    status: 'busy',
    auto: true,
    addl: act.addl,
    cap: act.cap,
    trip: {
      from: act.from,
      to: act.to,
      startDT: dtOf(act.start, act.startTime, '06:00'),
      endDT: dtOf(act.end, act.endTime, '18:00'),
    },
    freeCity: last.to,
    freeFrom: last.end,
    freeTime: last.endTime,
  };
}

function offToday(s: StatusState, td: string): Effective | null {
  const off = [...s.plan]
    .reverse()
    .find((p) => p.kind === 'off' && p.start && p.start <= td && (p.end || p.start) >= td);
  if (off)
    return {
      status: 'off',
      auto: true,
      backFrom: addDays(off.end || off.start, 1),
      note: off.note,
    };
  if (s.days[td] !== 'off') return null;
  let back = addDays(td, 1);
  while (s.days[back] === 'off') back = addDays(back, 1);
  return { status: 'off', auto: true, backFrom: back, note: '' };
}

function fromPlan(s: StatusState, td: string): Effective | null {
  const saved = s.updated.slice(0, 10);
  const free = [...s.plan]
    .reverse()
    .find(
      (p) =>
        p.kind === 'free' && p.start && p.start <= td && (p.end || '9999') >= td && p.start > saved,
    );
  if (free) return { status: 'free', auto: true, currentLocation: free.from };
  let ended: PlanItem | null = null;
  for (const p of tripsOf(s))
    if (!p.done && p.end < td && p.end >= saved && (!ended || p.end > ended.end)) ended = p;
  return ended ? { status: 'free', auto: true, currentLocation: ended.to } : null;
}

function manual(s: StatusState): Effective {
  const st = s.status || 'free';
  const trip =
    st !== 'free' && s.departDate && s.freeFrom && s.currentLocation && s.freeCity
      ? {
          from: s.currentLocation,
          to: s.freeCity,
          startDT: dtOf(s.departDate, s.departTime, '06:00'),
          endDT: dtOf(s.freeFrom, s.freeTime, '18:00'),
        }
      : null;
  return {
    status: st,
    auto: false,
    addl: st !== 'free' ? s.addl : '',
    cap: s.addlCap,
    trip,
    currentLocation: s.currentLocation,
    freeCity: s.freeCity,
    freeFrom: s.freeFrom,
    freeTime: s.freeTime,
  };
}

export type DayState = DayMark | 'busyend';
/** what a day shows in the calendar strip: a hand-set mark first, then the plan, then the manual status */
export function dayState(s: StatusState, day: string, e: Effective, td: string): DayState {
  if (s.days[day]) return s.days[day];
  let st = 'free' as DayState;
  for (const p of s.plan) {
    if (!p.start) continue;
    const end = p.end || p.start;
    if (p.kind === 'off' && p.start <= day && end >= day) st = 'off';
    if (p.kind === 'trip' && !p.done && st !== 'off' && p.start <= day && end >= day)
      st = day === end && p.start !== end && st !== 'busy' ? 'busyend' : 'busy';
  }
  if (st === 'free' && !e.auto && s.status !== 'free') {
    if (s.freeFrom)
      st = day >= td && day < s.freeFrom ? 'busy' : day === s.freeFrom ? 'busyend' : st;
    else if (day === td) st = 'busy';
  }
  return day === td && st === 'free' && e.status === 'busy' ? 'busy' : st;
}

/** a tap on a day: auto → free → busy → off → auto */
export function nextMark(m: DayMark | undefined): DayMark | undefined {
  const order: (DayMark | undefined)[] = [undefined, 'free', 'busy', 'off'];
  return order[(order.indexOf(m) + 1) % order.length];
}
