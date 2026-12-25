/* ⚙️ The planner's settings and last places, kept in the browser under the old page's keys (rp_*). */
import { Injectable, inject, signal } from '@angular/core';
import { KEYS, LocalSettings, type Key } from '../../core/storage';
import { type Mode, MODES } from '../../lib/planner/calc';
import { DEFAULT_CFG, type Place, type PlCfg } from '../../lib/planner/model';

@Injectable()
export class PlannerCfg {
  private readonly ls = inject(LocalSettings);
  readonly cfg = signal<PlCfg>(this.loadCfg());

  private json<T>(k: Key, d: T): T {
    try {
      const v = this.ls.get(k);
      return v ? (JSON.parse(v) as T) : d;
    } catch {
      return d;
    }
  }
  private loadCfg(): PlCfg {
    const c = { ...DEFAULT_CFG, ...this.json<Partial<PlCfg>>(KEYS.plCfg, {}) };
    return { ...c, own: c.own ?? {}, vig: c.vig ?? {}, km: c.km ?? {}, sp: c.sp ?? {} };
  }
  /** changes some settings and keeps them */
  patch(p: Partial<PlCfg>): void {
    this.cfg.update((c) => ({ ...c, ...p }));
    this.ls.set(KEYS.plCfg, JSON.stringify(this.cfg()));
  }

  place(which: 'from' | 'to' | 'via'): Place | null {
    return this.json<Place | null>(
      which === 'from' ? KEYS.plFrom : which === 'to' ? KEYS.plTo : KEYS.plVia,
      null,
    );
  }
  setPlace(which: 'from' | 'to' | 'via', p: Place | null): void {
    this.ls.set(
      which === 'from' ? KEYS.plFrom : which === 'to' ? KEYS.plTo : KEYS.plVia,
      JSON.stringify(p),
    );
  }
  mode(): Mode {
    const m = this.json<string>(KEYS.plMode, 'auto');
    return (MODES as string[]).includes(m) ? (m as Mode) : 'auto';
  }
  setMode(m: Mode): void {
    this.ls.set(KEYS.plMode, JSON.stringify(m));
  }
}
