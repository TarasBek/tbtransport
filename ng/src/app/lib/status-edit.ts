/* ✏️ Changes the driver makes to the status: «unloaded», checks and clean-up before saving. Plain functions. */
import { type StatusState } from './status';

/** «I unloaded»: free in the arrival town; the latest started trip gets marked done */
export function unloadTarget(s: StatusState, td: string): { city: string; index: number } {
  let best = -1;
  s.plan.forEach((p, i) => {
    if (
      p.kind === 'trip' &&
      p.start &&
      !p.done &&
      p.start <= td &&
      (best < 0 || p.start > s.plan[best].start)
    )
      best = i;
  });
  const city =
    s.status !== 'free' && s.freeCity
      ? s.freeCity
      : best >= 0
        ? s.plan[best].to || s.currentLocation
        : s.currentLocation;
  return { city, index: best };
}

export function unloaded(s: StatusState, td: string): StatusState {
  const u = unloadTarget(s, td);
  const plan = s.plan.map((p, i) =>
    i === u.index ? { ...p, done: true, end: !p.end || p.end > td ? td : p.end } : p,
  );
  return {
    ...s,
    plan,
    status: 'free',
    currentLocation: u.city,
    freeCity: u.city,
    freeFrom: '',
    freeTime: '',
    departDate: '',
    departTime: '',
  };
}

/** what still needs «open for extra load: yes / no» before saving */
export function missingAddl(s: StatusState, td: string): string[] {
  const miss = s.status !== 'free' && !s.addl ? ['—'] : [];
  for (const p of s.plan)
    if (p.kind === 'trip' && !p.done && (p.end || p.start || '9999') >= td && !p.addl)
      miss.push((p.from || '?') + ' → ' + (p.to || '?'));
  return miss;
}

/** before saving: empty plan rows and past day marks go */
export function cleaned(s: StatusState, td: string): StatusState {
  const days = Object.fromEntries(Object.entries(s.days).filter(([k]) => k >= td));
  return {
    ...s,
    days,
    plan: s.plan.filter((p) => p.from || p.to || (p.kind === 'off' && p.start)),
  };
}
