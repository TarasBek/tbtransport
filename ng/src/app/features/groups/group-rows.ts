/* One line per member, ready to draw: who, where, how far, standing or driving. */
import { isOld, kmTo, motion, ordered, type Loc, type Member, type Motion } from '../../lib/convoy';
import { type LatLng } from '../../lib/km';
import { type GroupView } from '../../core/groups';

const HOUR = 60;

export interface Row {
  m: Member;
  l?: Loc;
  mine: boolean;
  km: number | null;
  motion: Motion | null;
  /** green: standing, you can meet */
  open: boolean;
  old: boolean;
  wa: string | null;
}

export function rowsOf(v: GroupView, me: string, at: LatLng | null): Row[] {
  const rows = v.members.map((m) => {
    const l = v.locs.get(m.user_id),
      mine = m.user_id === me,
      mo = l ? motion(l) : null;
    return {
      m,
      l,
      mine,
      km: mine ? null : kmTo(at, l),
      motion: mo,
      open: mo?.kind === 'stand',
      old: isOld(l),
      wa: mine ? null : (v.wa?.get(m.user_id) ?? null),
    };
  });
  return ordered(rows, at);
}

/** [translation key, params] for «standing / driving» */
export function motionText(mo: Motion): [string, Record<string, string | number>] {
  if (mo.kind === 'unknown') return ['grp.mo.unknown', {}];
  if (mo.kind === 'road') return mo.kmh ? ['grp.mo.roadKmh', { n: mo.kmh }] : ['grp.mo.road', {}];
  if (!mo.minutes) return ['grp.mo.stand', {}];
  return mo.minutes < HOUR
    ? ['grp.mo.standMin', { m: mo.minutes }]
    : ['grp.mo.standHm', { h: Math.floor(mo.minutes / HOUR), m: mo.minutes % HOUR }];
}
export const motionIcon = (mo: Motion | null): string =>
  !mo ? '' : mo.kind === 'road' ? '🚐' : mo.kind === 'stand' ? '🅿️' : '❔';
