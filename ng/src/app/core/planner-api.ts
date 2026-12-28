/* 🛣 TomTom for the road planner: routes with country / toll sections (the shape the old connector gave),
   place search, my position as a place, and the exact French toll tables. */
import { Injectable, inject } from '@angular/core';
import { type FrTolls, frTolls, type FrTollData } from '../lib/planner/frtoll';
import { type TtFeature, type TtRouteArgs, type TtSection } from '../lib/planner/model';
import { PlannerError } from '../lib/planner/detour';
import { type TtHit, type PlaceHit, placeOfHit, plzQ, postalHits } from '../lib/planner/places';
import { type Place } from '../lib/planner/model';
import { cc2 } from '../lib/load-place';
import { Geo } from '../platform/geo';
import { APP_CONFIG } from './config';
import { KEYS, LocalSettings } from './storage';

const API = 'https://api.tomtom.com';
const RT: Record<string, string> = { fast: 'fastest', short: 'short', eco: 'eco' };
const MAX_AREAS = 10;
const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const HTTP_BUSY = 429;
const HTTP_BAD = 400;
/** TomTom answers a few route requests per second and stops a long one itself after ~30 s */
const GAP_MS = 220;
const BUSY_TRIES = 4;
const BUSY_MS = 700;
const TIMEOUT_MS = 35_000;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const POSTAL_LIMIT = 30;
const SEARCH_LIMIT = 6;
/** shorter codes are only a region («93») */
const WHOLE_CODE = 4;
const COORD_DIGITS = 5;

interface TtRoute {
  summary: { lengthInMeters: number; travelTimeInSeconds: number };
  legs?: {
    points?: { latitude: number; longitude: number }[];
    summary?: { travelTimeInSeconds?: number };
  }[];
  sections?: {
    sectionType: string;
    startPointIndex: number;
    endPointIndex: number;
    countryCode?: string;
  }[];
}
/** «TOLL_VIGNETTE» → «tollVignette» */
const camel = (s: string) =>
  s.toLowerCase().replace(/_([a-z])/g, (_m, c: string) => c.toUpperCase());

/** one classic Routing API route → the connector's GeoJSON feature (coordinates [lon, lat]) */
function featureOf(r: TtRoute, cc2: (iso3: string) => string): TtFeature {
  const coords: [number, number][] = [],
    progress: { pointIndex: number; travelTimeInSeconds: number }[] = [];
  let time = 0;
  for (const L of r.legs ?? []) {
    progress.push({ pointIndex: coords.length, travelTimeInSeconds: time });
    for (const p of L.points ?? []) coords.push([p.longitude, p.latitude]);
    time += L.summary?.travelTimeInSeconds ?? 0;
  }
  progress.push({ pointIndex: coords.length - 1, travelTimeInSeconds: time });
  const sections: Record<string, TtSection[]> = {};
  for (const s of r.sections ?? []) {
    const t = camel(s.sectionType);
    if (t === 'travelMode') continue;
    (sections[t] ??= []).push({
      startPointIndex: s.startPointIndex,
      endPointIndex: s.endPointIndex,
      ...(s.countryCode ? { countryCodeISO2: cc2(s.countryCode) } : {}),
    });
  }
  return {
    geometry: { coordinates: coords },
    properties: { summary: r.summary, sections, progress },
  };
}

@Injectable({ providedIn: 'root' })
export class PlannerApi {
  private readonly key = inject(APP_CONFIG).tomtomKey;
  private readonly geo = inject(Geo);
  private readonly settings = inject(LocalSettings);
  private fr: Promise<FrTolls | null> | null = null;
  private next = 0;

  /** a route (and alternatives); avoidAreas = boxes not to drive through */
  async route(a: TtRouteArgs): Promise<TtFeature[]> {
    await this.turn();
    const locs = a.locations.map((p) => p[1] + ',' + p[0]).join(':');
    const q: Record<string, string | string[] | undefined> = {
      routeType: RT[a.routeType],
      travelMode: 'car',
      avoid: a.avoid,
      sectionType: a.sectionType,
      computeTravelTimeFor: 'all',
      maxAlternatives: a.maxAlternatives ? String(a.maxAlternatives) : undefined,
    };
    const body = a.avoidAreas?.length
      ? {
          avoidAreas: {
            rectangles: a.avoidAreas.slice(0, MAX_AREAS).map((b) => ({
              southWestCorner: { latitude: b[0], longitude: b[1] },
              northEastCorner: { latitude: b[2], longitude: b[3] },
            })),
          },
        }
      : null;
    const j = (await this.get('/routing/1/calculateRoute/' + locs + '/json', q, body)) as {
      routes?: TtRoute[];
    };
    return (j.routes ?? []).map((r) => featureOf(r, cc2));
  }

  /** requests start one after another, not all at once (TomTom refuses more than a few per second) */
  private async turn(): Promise<void> {
    const now = Date.now(),
      at = Math.max(now, this.next);
    this.next = at + GAP_MS;
    if (at > now) await pause(at - now);
  }

  /** places as you type; a postal code alone lists the towns with that code */
  async search(text: string): Promise<PlaceHit[] | 'none'> {
    const pz = plzQ(text);
    const q = pz
      ? {
          typeahead: 'true',
          idxSet: 'Geo',
          limit: String(POSTAL_LIMIT),
          countrySet: pz.cc || undefined,
        }
      : { typeahead: 'true', idxSet: 'Geo,PAD,Addr,Str,POI', limit: String(SEARCH_LIMIT) };
    const j = (await this.get(
      '/search/2/search/' + encodeURIComponent(pz ? pz.q : text) + '.json',
      { language: 'de-DE', ...q },
    )) as { results?: TtHit[] };
    const hits = j.results ?? [];
    if (!pz)
      return hits.map((h) => ({ place: placeOfHit(h) })).filter((h): h is PlaceHit => !!h.place);
    const r = postalHits(hits, pz.q);
    return r.length ? r : 'none';
  }

  /** the place a dispatcher wrote («FR», «93», «Tremblay en France»): the town whose postal code starts like that */
  async find(s: { cc: string; plz: string; town: string }): Promise<Place | null> {
    const whole = s.plz.length >= WHOLE_CODE,
      text = [whole ? s.plz : '', s.town].filter(Boolean).join(' ');
    if (!text) return null;
    const j = (await this.get('/search/2/search/' + encodeURIComponent(text) + '.json', {
      language: 'de-DE',
      idxSet: 'Geo',
      limit: String(POSTAL_LIMIT),
      countrySet: s.cc || undefined,
    })) as { results?: TtHit[] };
    const hits = (j.results ?? []).map((h) => ({ h, place: placeOfHit(h) })),
      code = s.plz.replace(/\D/g, '');
    const near = hits.find(
      ({ h }) => code && (h.address?.postalCode ?? '').replace(/\D/g, '').startsWith(code),
    );
    return (near ?? hits[0])?.place ?? null;
  }

  /** «📍 my position»: GPS + the TomTom address of that point */
  async here(): Promise<Place> {
    const g = await this.geo.position();
    let addr: TtHit['address'] = {};
    try {
      const j = (await this.get('/search/2/reverseGeocode/' + g[0] + ',' + g[1] + '.json', {
        language: 'de-DE',
      })) as { addresses?: { address?: TtHit['address'] }[] };
      addr = j.addresses?.[0]?.address ?? {};
    } catch {
      /* no address: the coordinates are shown instead */
    }
    this.settings.set(KEYS.lastPos, JSON.stringify({ lat: g[0], lon: g[1], t: Date.now() }));
    const label =
      (addr.freeformAddress ?? g[0].toFixed(COORD_DIGITS) + ', ' + g[1].toFixed(COORD_DIGITS)) +
      (addr.countryCode ? ', ' + addr.countryCode : '');
    return { label, g, cc: addr.countryCode ?? '' };
  }

  /** the French toll tables (a file next to the app); null when they cannot be loaded */
  frTolls(): Promise<FrTolls | null> {
    this.fr ??= fetch('frtoll.json')
      .then((r) => (r.ok ? (r.json() as Promise<FrTollData>) : null))
      .then((d) => (d?.st ? frTolls(d) : null))
      .catch(() => null);
    return this.fr;
  }

  private async get(
    path: string,
    params: Record<string, string | string[] | undefined>,
    body: unknown = null,
  ): Promise<unknown> {
    const qs = new URLSearchParams({ key: this.key });
    for (const [k, v] of Object.entries(params))
      for (const x of Array.isArray(v) ? v : v ? [v] : []) qs.append(k, x);
    const url = API + path + '?' + qs.toString();
    let r: Response;
    try {
      r = await this.ask(url, body);
    } catch {
      throw new PlannerError('network');
    }
    if (r.status === HTTP_UNAUTHORIZED || r.status === HTTP_FORBIDDEN)
      throw new PlannerError('tt_key');
    if (r.status === HTTP_BUSY) throw new PlannerError('busy');
    if (r.status >= HTTP_BAD) throw new PlannerError('http_' + r.status);
    return r.json();
  }

  /** one request; «too many at once» is asked again after a short pause */
  private async ask(url: string, body: unknown): Promise<Response> {
    for (let n = 1; ; n++) {
      const r = await fetch(url, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
        ...(body
          ? {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(body),
            }
          : {}),
      });
      if (r.status !== HTTP_BUSY || n >= BUSY_TRIES) return r;
      await pause(BUSY_MS * n);
    }
  }
}
