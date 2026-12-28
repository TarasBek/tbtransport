/* ⭐ Saved routes (ns «planer», shared with the old page): open without calculating again, save, update, delete. */
import { Injectable, computed, inject, signal } from '@angular/core';
import { DocsStore } from '../../core/docs-store';
import { type Route } from '../../lib/planner/model';
import {
  type Packed,
  type PackedPlaces,
  packRoute,
  type Saved,
  unpackRoute,
} from '../../lib/planner/pack';
import { itemName, sumLine } from '../../lib/planner/notes';
import { totals } from '../../lib/planner/plan';
import { PlannerState } from './planner-state';
import { PlannerText } from './planner-text';
import { PlannerWhole } from './planner-whole';

const NS = 'planer';
const ID_BASE = 36;

@Injectable()
export class PlannerSaved {
  private readonly docs = inject(DocsStore);
  private readonly st = inject(PlannerState);
  private readonly whole = inject(PlannerWhole);
  private readonly tx = inject(PlannerText);
  private readonly src = this.docs.list(NS);
  readonly error = this.src.error;
  /** newest first; rows without a route are skipped */
  readonly list = computed<Saved[] | null>(() => {
    const rows = this.src.rows();
    if (!rows) return null;
    return rows
      .map((r) => {
        const x = (r.data ?? {}) as Partial<Saved>;
        return {
          id: r.id,
          name: x.name ?? '',
          sum: x.sum ?? '',
          saved: x.saved ?? '',
          json: x.json ?? '',
        };
      })
      .filter((x) => x.json)
      .sort((a, b) => String(b.saved).localeCompare(String(a.saved)));
  });
  /** the saved route on screen, and the number of changes it already has */
  private readonly mine = signal<{ id: string; name: string; at: number; route: Route } | null>(
    null,
  );
  /** only while that route is on screen (a new calculation is a new route) */
  readonly cur = computed(() => {
    const c = this.mine();
    return c && c.route === this.st.route() ? c : null;
  });
  readonly dirty = computed(() => {
    const c = this.cur();
    return !!c && this.st.changes() !== c.at;
  });
  /** a translation key: saving…, saved, failed */
  readonly msg = signal('');

  async save(name: string, asNew: boolean): Promise<void> {
    const p = this.st.plan(),
      e = this.st.ends();
    if (!p || !e) return;
    const w = this.whole.ready();
    const mapy = !!p.route.mapy;
    const o = mapy
      ? { ...e, days: p.days, again: true }
      : packRoute(p, e, (it) => itemName(this.tx.f, it), w ? { url: w.url, leaks: w.leaks } : null);
    const id = (!asNew && this.cur()?.id) || 'r' + Date.now().toString(ID_BASE);
    this.msg.set('pl.sv.saving');
    try {
      await this.docs.put(NS, id, {
        name,
        sum: mapy ? 'Mapy.com' : sumLine(this.tx.f, p, totals(p)),
        saved: new Date().toISOString(),
        json: JSON.stringify(o),
      });
      this.mine.set({ id, name, at: this.st.changes(), route: p.route });
      this.msg.set('pl.sv.saved');
    } catch {
      this.msg.set('pl.sv.fail');
    }
  }

  /** places without a road: the road is calculated now */
  private async again(x: Saved, o: PackedPlaces): Promise<boolean> {
    for (const w of ['from', 'to', 'via'] as const) this.st.setPlace(w, o[w]);
    this.st.days.set(o.days);
    this.msg.set('');
    await this.st.calc();
    const route = this.st.route();
    if (this.st.err() || !route) return false;
    this.mine.set({ id: x.id, name: x.name, at: this.st.changes(), route });
    return true;
  }

  /** opens a saved route; false when it cannot be read */
  async open(x: Saved): Promise<boolean> {
    let o: Packed | PackedPlaces;
    try {
      o = JSON.parse(x.json) as Packed | PackedPlaces;
    } catch {
      return false;
    }
    if ('again' in o) return this.again(x, o);
    const u = unpackRoute(o);
    this.st.setPlace('from', u.from);
    this.st.setPlace('to', u.to);
    this.st.setPlace('via', u.via);
    this.st.days.set(u.days);
    this.st.err.set('');
    this.st.show(u.route, null, u.avoid, u.det);
    this.whole.reset(o.whole);
    this.mine.set({ id: x.id, name: x.name, at: this.st.changes(), route: u.route });
    this.msg.set('');
    void this.st.refreshOld();
    return true;
  }

  /** «save as new»: the next save makes a new copy */
  forget(): void {
    this.mine.set(null);
    this.msg.set('');
  }

  async remove(id: string): Promise<void> {
    await this.docs.remove(NS, id);
    if (this.mine()?.id === id) this.mine.set(null);
  }
}
