/* 🛣 The planner screen's state: places, the calculated route, avoided stretches and their detours. */
import { Injectable, computed, inject, signal } from '@angular/core';
import { MapyApi } from '../../core/mapy-api';
import { PlannerApi } from '../../core/planner-api';
import { type Mode, type Note } from '../../lib/planner/calc';
import { calcRoute, type Option } from '../../lib/planner/choose';
import { detFresh, detour } from '../../lib/planner/detour';
import {
  type DetState,
  isDet,
  type Item,
  type Place,
  type Plan,
  type Route,
} from '../../lib/planner/model';
import { netOf } from '../../lib/planner/plan';
import { PlannerCfg } from './planner-cfg';
import { errKey } from './planner-errors';

export type Which = 'from' | 'to' | 'via';

@Injectable()
export class PlannerState {
  private readonly api = inject(PlannerApi);
  private readonly mapy = inject(MapyApi);
  private readonly store = inject(PlannerCfg);
  readonly from = signal<Place | null>(this.store.place('from'));
  readonly to = signal<Place | null>(this.store.place('to'));
  readonly via = signal<Place | null>(this.store.place('via'));
  readonly days = signal('');
  readonly mode = signal<Mode>(this.store.mode());
  readonly noCC = signal<Record<string, boolean>>({});
  readonly route = signal<Route | null>(null);
  readonly note = signal<Note | null>(null);
  readonly avoid = signal<Record<string, boolean>>({});
  readonly det = signal<Record<string, DetState>>({});
  /** the roads to choose from after a calculation */
  readonly options = signal<Option[]>([]);
  /** some roads did not load */
  readonly partial = signal(false);
  readonly busy = signal(false);
  /** a translation key */
  readonly err = signal('');
  /** bumped on every change the saved copy does not have yet */
  readonly changes = signal(0);
  private readonly now = new Date();

  readonly plan = computed<Plan | null>(() => {
    const route = this.route();
    return route
      ? {
          route,
          avoid: this.avoid(),
          det: this.det(),
          cfg: this.store.cfg(),
          days: this.days(),
          now: this.now,
        }
      : null;
  });
  readonly ends = computed(() => {
    const from = this.from(),
      to = this.to();
    return from && to ? { from, to, via: this.via() } : null;
  });

  setPlace(which: Which, p: Place | null): void {
    ({ from: this.from, to: this.to, via: this.via })[which].set(p);
    this.store.setPlace(which, p);
  }
  setMode(m: Mode): void {
    this.mode.set(m);
    this.store.setMode(m);
  }

  async calc(): Promise<void> {
    const e = this.ends();
    if (this.busy()) return;
    if (!e) return this.err.set('pl.err.pick');
    this.busy.set(true);
    this.err.set('');
    try {
      const fr = await this.api.frTolls();
      const r = await calcRoute(
        {
          ...e,
          mode: this.mode(),
          days: this.days(),
          noCC: this.noCC(),
          cfg: this.store.cfg(),
          now: this.now,
          fr,
          mapy: (pts) => this.mapy.road(pts),
        },
        (a) => this.api.route(a),
      );
      this.show(r.best.route, r.note, r.best.avoid, r.best.det);
      this.options.set(r.options);
      this.partial.set(r.partial);
    } catch (er) {
      this.err.set(errKey(er, 'pl.err.noRoute'));
    }
    this.busy.set(false);
    if (this.mode() === 'cheap' && this.route()?.items.length) await this.cheapest();
  }

  /** «cheapest»: every detour that costs less than its toll */
  private async cheapest(): Promise<void> {
    await this.setPay(null, false);
    const p = this.plan();
    for (const it of p?.route.items ?? []) {
      const d = this.det()[it.id];
      if (p && isDet(d) && netOf(p, it, d) < 0) this.setAvoid(it.id, false);
    }
  }

  /** another road from the list */
  choose(o: Option): void {
    this.changes.update((n) => n + 1);
    this.route.set(o.route);
    this.note.set(null);
    this.avoid.set(o.avoid);
    this.det.set(o.det);
  }

  /** a new or opened route */
  show(
    route: Route,
    note: Note | null,
    avoid: Record<string, boolean>,
    det: Record<string, DetState>,
  ): void {
    this.options.set([]);
    this.partial.set(false);
    this.route.set(route);
    this.note.set(note);
    this.avoid.set(avoid);
    this.det.set(det);
  }

  private setDet(id: string, d: DetState): void {
    this.det.update((m) => ({ ...m, [id]: d }));
  }
  private setAvoid(id: string, on: boolean): void {
    this.avoid.update((m) => ({ ...m, [id]: on }));
  }

  /** looks for detours of the given stretches (marked avoided first) */
  private async findDetours(items: Item[]): Promise<void> {
    const p = this.plan();
    if (!p) return;
    for (const it of items) this.setDet(it.id, { pending: true });
    await Promise.all(
      items.map(async (it) => {
        try {
          this.setDet(it.id, await detour(p, it, (a) => this.api.route(a)));
        } catch (er) {
          this.setDet(it.id, { err: errKey(er, 'pl.err.noDetour') });
          this.setAvoid(it.id, false);
        }
      }),
    );
  }

  /** «avoid» / «drive the toll road» */
  async toggle(it: Item): Promise<void> {
    this.changes.update((n) => n + 1);
    if (this.avoid()[it.id]) return this.setAvoid(it.id, false);
    this.setAvoid(it.id, true);
    const p = this.plan();
    if (p && !detFresh(p, it)) await this.findDetours([it]);
  }

  /** paid roads of a country (all when cc is null): on → drive them, off → detours */
  async setPay(cc: string | null, on: boolean): Promise<void> {
    const its = (this.route()?.items ?? []).filter((it) => cc == null || it.cc === cc);
    this.changes.update((n) => n + 1);
    for (const it of its) this.setAvoid(it.id, !on);
    const p = this.plan();
    if (on || !p) return;
    await this.findDetours(its.filter((it) => !detFresh(p, it)));
  }

  /** detours saved before the detour fix are looked for again */
  async refreshOld(): Promise<void> {
    const p = this.plan();
    if (!p) return;
    const old = p.route.items.filter(
      (it) => this.avoid()[it.id] && 'ok' in (this.det()[it.id] ?? {}) && !detFresh(p, it),
    );
    if (!old.length) return;
    await this.findDetours(old);
    this.changes.update((n) => n + 1);
  }

  /** keep out of a country (transit outside the EU) and calculate again */
  noCountry(cc: string | null): void {
    this.noCC.update((m) => (cc ? { ...m, [cc]: true } : {}));
    void this.calc();
  }
}
