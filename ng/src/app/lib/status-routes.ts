/* 🗺 Road routes saved with the status, so the logists' map draws the road, not a straight line. Plain functions. */
import { norm } from './trips';
import { distanceKm, type LatLng } from './km';
import { type StatusState } from './status';

export const routeKey = (a: string, b: string): string => norm(a) + '|' + norm(b);

/** trips the logists' page may show: upcoming plan trips and the manual trip */
export function neededTrips(s: StatusState, td: string): [string, string][] {
  const L: [string, string][] = s.plan
    .filter(
      (p) => p.kind === 'trip' && p.from && p.to && !p.done && (p.end || p.start || '9999') >= td,
    )
    .map((p) => [p.from, p.to]);
  if (s.status !== 'free' && s.currentLocation && s.freeCity)
    L.push([s.currentLocation, s.freeCity]);
  return L;
}

/** Douglas–Peucker in km: fewer points, same shape */
export function simplify(pts: LatLng[], tol: number): LatLng[] {
  if (pts.length < 3) return pts;
  const keep = new Set([0, pts.length - 1]),
    stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop() as [number, number];
    let far = -1,
      dist = 0;
    for (let i = a + 1; i < b; i++) {
      const d = segDist(pts[i], pts[a], pts[b]);
      if (d > dist) [far, dist] = [i, d];
    }
    if (far > 0 && dist > tol) {
      keep.add(far);
      stack.push([a, far], [far, b]);
    }
  }
  return pts.filter((_p, i) => keep.has(i));
}

function segDist(p: LatLng, a: LatLng, b: LatLng): number {
  const ab = distanceKm(a, b);
  if (!ab) return distanceKm(p, a);
  const t = Math.max(
    0,
    Math.min(
      1,
      ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) /
        ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2),
    ),
  );
  return distanceKm(p, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
}
