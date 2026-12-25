/* 🚐 The status screen's data: the own status (with the profile laid over it), saving with road routes for the
   logists' map, and the vignettes valid now. */
import { Injectable, computed, inject } from '@angular/core';
import { Cities } from '../../core/cities';
import { DocsStore } from '../../core/docs-store';
import { MeService } from '../../core/me';
import { Routing } from '../../core/routing';
import { overlay, StatusStore } from '../../core/status-store';
import { positionOf } from '../../lib/cities';
import { todayIso } from '../../lib/dates';
import { type RouteLine, type StatusState } from '../../lib/status';
import { neededTrips, routeKey, simplify } from '../../lib/status-routes';
import { validVignettes } from '../../lib/vignettes';

const FINE_KM = 0.6;
const COARSE_KM = 1.5;
const MAX_POINTS = 260;

@Injectable({ providedIn: 'root' })
export class StatusService {
  private readonly store = inject(StatusStore);
  private readonly me = inject(MeService);
  private readonly routing = inject(Routing);
  private readonly cities = inject(Cities);
  private readonly expenses = inject(DocsStore).list('ausgaben');

  readonly state = computed(() => {
    const s = this.store.state();
    return s && overlay(s, this.me.me());
  });
  readonly link = this.store.link;
  readonly profile = computed(() => !!this.me.me());
  readonly vignettes = computed(() =>
    validVignettes(
      (this.expenses.rows() ?? []).map((r) => r.data as Record<string, unknown>),
      todayIso(),
    ),
  );

  async load(): Promise<void> {
    void this.cities.load();
    await Promise.all([this.me.load().catch(() => null), this.store.load()]);
  }

  /** keeps the road routes it already has, asks TomTom for new ones; false when a route could not be built */
  async save(s: StatusState): Promise<boolean> {
    const { routes, ok } = await this.routes(s);
    await this.store.save(overlay({ ...s, routes }, this.me.me()));
    return ok;
  }

  private async routes(
    s: StatusState,
  ): Promise<{ routes: Record<string, RouteLine>; ok: boolean }> {
    const out: Record<string, RouteLine> = {};
    let ok = true;
    await this.cities.load();
    for (const [from, to] of neededTrips(s, todayIso())) {
      const k = routeKey(from, to);
      if (out[k]) continue;
      if (s.routes[k]?.p) {
        out[k] = s.routes[k];
        continue;
      }
      const line = await this.line(from, to).catch(() => null);
      if (line) out[k] = line;
      else ok = false;
    }
    return { routes: out, ok };
  }

  private async line(from: string, to: string): Promise<RouteLine | null> {
    const list = this.cities.list();
    const a = positionOf(list, from) ?? (await this.routing.locate(from)),
      b = positionOf(list, to) ?? (await this.routing.locate(to));
    if (!a || !b) return null;
    const r = await this.routing.line(a, b);
    if (!r) return null;
    let p = simplify(r.p, FINE_KM);
    if (p.length > MAX_POINTS) p = simplify(p, COARSE_KM);
    return { p, km: r.km, min: r.min };
  }
}
