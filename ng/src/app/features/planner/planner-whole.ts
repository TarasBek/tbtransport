/* 🗺 The checked one-link route a saved route may carry (made by an earlier version of the old page): it is kept
   while the route stays as it was, and saved again with it. The old page no longer builds new ones. */
import { Injectable, computed, inject, signal } from '@angular/core';
import { type Route } from '../../lib/planner/model';
import { avList } from '../../lib/planner/plan';
import { PlannerState } from './planner-state';

interface WholeLink {
  key: string;
  url: string;
  leaks: number;
  route: Route | null;
}

@Injectable()
export class PlannerWhole {
  private readonly st = inject(PlannerState);
  private readonly link = signal<WholeLink | null>(null);

  /** what the link depends on: the avoided stretches and the places */
  private readonly key = computed(() => {
    const p = this.st.plan(),
      e = this.st.ends();
    if (!p || !e) return '';
    return (
      avList(p)
        .map((it) => it.id)
        .join(',') +
      '|' +
      (e.via?.label ?? '') +
      '|' +
      e.from.label +
      '|' +
      e.to.label
    );
  });
  /** the link, if it fits the route as it is now */
  readonly ready = computed(() => {
    const s = this.link();
    return s && s.key === this.key() && s.route === this.st.route() ? s : null;
  });

  reset(saved: { url: string; leaks: number } | null): void {
    this.link.set(
      saved?.url
        ? { key: this.key(), url: saved.url, leaks: saved.leaks, route: this.st.route() }
        : null,
    );
  }
}
