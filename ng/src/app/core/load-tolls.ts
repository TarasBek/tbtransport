/* 💶 Tolls of a load's real route (TomTom, country by country), asked once per load and kept on the phone under
   the old app's key (tb_toll2), so both apps share the answers. */
import { Injectable, inject, signal } from '@angular/core';
import { type LatLng } from '../lib/km';
import { routeTolls, TOLL_KEEP, tollKey, type RouteTolls } from '../lib/load-tolls';
import { type Load } from '../lib/loads.model';
import { PlannerApi } from './planner-api';
import { KEYS, LocalSettings } from './storage';

type Kept = RouteTolls & { at: number };
/** a pause between two route requests (TomTom allows a few per second) */
const GAP_MS = 250;

@Injectable({ providedIn: 'root' })
export class LoadTolls {
  private readonly api = inject(PlannerApi);
  private readonly ls = inject(LocalSettings);
  private readonly kept = signal<Record<string, Kept>>(this.read());
  private readonly queue: Load[] = [];
  private readonly failed = new Set<string>();
  private running = false;

  /** the tolls of a load if known; otherwise null and they are asked in the background */
  of(l: Load): RouteTolls | null {
    const t = this.kept()[tollKey(l)];
    if (t) return t;
    this.want(l);
    return null;
  }

  private want(l: Load): void {
    if (!l.km || this.failed.has(l.id) || this.queue.some((x) => x.id === l.id)) return;
    this.queue.push(l);
    if (!this.running) void this.run();
  }

  private async run(): Promise<void> {
    this.running = true;
    for (let l = this.queue[0]; l; l = this.queue[0]) {
      try {
        const stops: LatLng[] = (l.info?.stops ?? []).flatMap((x) =>
          x.lat != null && x.lng != null ? [[x.lat, x.lng] as LatLng] : [],
        );
        const pts: LatLng[] = [[l.from_lat, l.from_lng], ...stops, [l.to_lat, l.to_lng]];
        const f = (
          await this.api.route({
            locations: pts.map((p) => [p[1], p[0]]),
            routeType: 'fast',
            response_detail: 'full',
            sectionType: ['country', 'tollRoad', 'tollVignette'],
          })
        )[0];
        if (!f) throw new Error('no_route');
        this.keep(tollKey(l), { ...routeTolls(f), at: Date.now() });
      } catch {
        this.failed.add(l.id); /* the average per km stays for this load */
      }
      this.queue.shift();
      await new Promise((r) =>
        setTimeout(r, GAP_MS),
      ); /* why: be gentle with TomTom's request limit */
    }
    this.running = false;
  }

  private keep(k: string, v: Kept): void {
    const all = { ...this.read(), [k]: v };
    const keys = Object.keys(all).sort((a, b) => all[b].at - all[a].at);
    for (const old of keys.slice(TOLL_KEEP)) delete all[old];
    this.ls.set(KEYS.loadTolls, JSON.stringify(all));
    this.kept.set(all);
  }

  private read(): Record<string, Kept> {
    try {
      return (JSON.parse(this.ls.get(KEYS.loadTolls) ?? '{}') as Record<string, Kept>) ?? {};
    } catch {
      return {}; /* a broken copy: ask again */
    }
  }
}
