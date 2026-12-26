/* 🗺 The small map of the logists' page: the outline of Europe, the trip (road or straight line) with the van
   where the schedule puts it, or a pulsing dot where the driver is. Only numbers for an SVG; no tiles, no GPS. */
import { positionOf, type City } from './cities';
import { type LatLng } from './km';
import { type Effective, type StatusState } from './status';
import { roadAt, roadOf, type Trip } from './status-view';

/* Mercator into the units of EU_PATH (the numbers of the old page) */
const SCALE = 639.5499514278786;
const X0 = 126.98508805751246;
const Y0 = 937.5216028501393;
/** height / width of the map box */
const RATIO = 0.62;
/** the map unit everything else is sized by: the box width / this */
const UNIT_W = 340;
const ONE_POINT_W = 230;
const MIN_W = 150;
const PAD_ROUTE = 1.25;
const PAD_LINE = 1.5;
const PAD_Y = 1.7;

export type Pt = [number, number];
export const euPoint = (g: LatLng): Pt => {
  const r = Math.PI / 180;
  return [SCALE * g[1] * r + X0, -SCALE * Math.log(Math.tan(Math.PI / 4 + (g[0] * r) / 2)) + Y0];
};

export interface MapLabel {
  at: Pt;
  text: string;
  anchor: 'start' | 'end';
}
export interface MapScene {
  viewBox: string;
  /** size unit: strokes and dots are multiples of it */
  u: number;
  tone: 'free' | 'busy' | 'off';
  /** the whole road (or line) and the part already driven */
  all: string;
  done: string;
  /** true when `all` is a saved road; false for a straight line */
  road: boolean;
  roadKm: number;
  start: Pt | null;
  end: Pt | null;
  van: Pt | null;
  /** where the driver is, when there is no trip */
  here: Pt | null;
  labels: MapLabel[];
}

const pathOf = (pts: Pt[]): string =>
  'M' + pts.map((p) => p[0].toFixed(2) + ',' + p[1].toFixed(2)).join('L');
const short = (s: string): string => s.replace(/,\s*[A-Z]{2}$/, '');

function box(pts: Pt[]): { viewBox: string; u: number } {
  const xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    y0 = Math.min(...ys),
    y1 = Math.max(...ys);
  const pad = pts.length > 2 ? PAD_ROUTE : PAD_LINE;
  let w = Math.max((x1 - x0) * pad, pts.length === 1 ? ONE_POINT_W : MIN_W),
    h = w * RATIO;
  if ((y1 - y0) * PAD_Y > h) [h, w] = [(y1 - y0) * PAD_Y, ((y1 - y0) * PAD_Y) / RATIO];
  const cx = (x0 + x1) / 2,
    cy = (y0 + y1) / 2;
  return {
    viewBox: [cx - w / 2, cy - h / 2, w, h].map((v) => v.toFixed(2)).join(' '),
    u: w / UNIT_W,
  };
}

const toneOf = (e: Effective): MapScene['tone'] =>
  e.status === 'free' ? 'free' : e.status === 'off' ? 'off' : 'busy';

/** the scene, or null when the place is unknown (then the page shows no map) */
export function mapScene(
  e: Effective,
  s: StatusState,
  list: readonly City[],
  now: number,
): MapScene | null {
  const t = e.status !== 'free' && e.status !== 'off' ? e.trip : null;
  if (t) {
    const scene = tripScene(t, s, list, now, toneOf(e));
    if (scene) return scene;
  }
  const where = e.currentLocation || s.currentLocation,
    c = positionOf(list, where);
  if (!c) return null;
  const p = euPoint(c);
  return {
    ...box([p]),
    tone: toneOf(e),
    all: '',
    done: '',
    road: false,
    roadKm: 0,
    start: null,
    end: null,
    van: null,
    here: p,
    labels: [{ at: p, text: short(where), anchor: 'start' }],
  };
}

function tripScene(
  t: Trip,
  s: StatusState,
  list: readonly City[],
  now: number,
  tone: MapScene['tone'],
): MapScene | null {
  const ca = positionOf(list, t.from),
    cb = positionOf(list, t.to);
  if (!ca || !cb) return null;
  const a = t.startDT?.getTime() ?? now,
    b = t.endDT?.getTime() ?? now;
  const share = Math.max(0, Math.min(1, b > a ? (now - a) / (b - a) : 1));
  const road = roadOf(s, t.from, t.to);
  let pts: Pt[], van: Pt, done: Pt[];
  if (road) {
    pts = road.p.map(euPoint);
    const at = roadAt(road, share);
    van = euPoint(at.pt);
    done = [...pts.slice(0, at.i), van];
  } else {
    pts = [euPoint(ca), euPoint(cb)];
    van = euPoint([ca[0] + (cb[0] - ca[0]) * share, ca[1] + (cb[1] - ca[1]) * share]);
    done = [pts[0], van];
  }
  const start = pts[0],
    end = pts[pts.length - 1],
    left = start[0] <= end[0];
  return {
    ...box(pts),
    tone,
    all: pathOf(pts),
    done: pathOf(done),
    road: !!road,
    roadKm: road ? Math.round(road.km) : 0,
    start,
    end,
    van,
    here: null,
    labels: [
      { at: start, text: short(t.from), anchor: left ? 'end' : 'start' },
      { at: end, text: short(t.to), anchor: left ? 'start' : 'end' },
    ],
  };
}
