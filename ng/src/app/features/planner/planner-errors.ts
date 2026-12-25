/* TomTom and planner errors → translation keys. */
import { PlannerError } from '../../lib/planner/detour';

const KNOWN: Record<string, string> = {
  tt_key: 'pl.err.key',
  busy: 'pl.err.busy',
  network: 'pl.err.tt',
  nocand: 'pl.err.nocand',
};
/** no_route → the given key (route or detour not found) */
export function errKey(e: unknown, noRoute: string): string {
  const code = e instanceof PlannerError ? e.code : '';
  if (code === 'no_route') return noRoute;
  return KNOWN[code] ?? 'pl.err.tt';
}
