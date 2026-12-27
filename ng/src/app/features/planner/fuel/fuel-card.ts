/* ⛽ Where to fill up on this road: the gauge says how far the tank lasts, the prices come from the ministries. */
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { FuelPrices } from '../../../core/fuel-prices';
import { NavChoice } from '../../../core/nav-app';
import { KEYS, LocalSettings } from '../../../core/storage';
import { formatEur, parseNum } from '../../../lib/money';
import { flag } from '../../../lib/planner/countries';
import {
  bestStops,
  drivenLine,
  FUEL_CC,
  measured,
  rangeKm,
  type Station,
  type Stop,
  TANK,
  type Tank,
} from '../../../lib/planner/fuel';
import { type Plan, type Route } from '../../../lib/planner/model';
import { pointUrl } from '../../../lib/planner/nav';
import { n1 } from '../../../lib/planner/notes';
import { Button } from '../../../shared/button/button';
import { Card } from '../../../shared/card/card';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { errKey } from '../planner-errors';
import { PlannerState } from '../planner-state';
import { PlannerText } from '../planner-text';
import { FuelGauge } from './fuel-gauge';

/** smaller savings are not worth a stop */
const WORTH_EUR = 2;
const TANK_MAX = 200;
const LITRE_DIGITS = 3;

@Component({
  selector: 'tb-pl-fuel',
  imports: [Button, Card, FuelGauge, TPipe],
  templateUrl: './fuel-card.html',
  styleUrls: ['../planner.css', './fuel-card.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FuelCard {
  private readonly st = inject(PlannerState);
  private readonly f = inject(PlannerText).f;
  private readonly prices = inject(FuelPrices);
  private readonly nav = inject(NavChoice);
  private readonly ls = inject(LocalSettings);
  private readonly plan = computed(() => this.st.plan() as Plan);
  private readonly line = computed(() => measured(drivenLine(this.plan())));
  /** the prices and the route they were asked for */
  private readonly found = signal<{ route: Route; list: Station[] } | null>(null);
  protected readonly tank = signal<Tank>(this.saved());
  protected readonly busy = signal(false);
  protected readonly err = signal('');

  protected readonly cc = computed(() =>
    FUEL_CC.filter((c) => this.plan().route.countries.some((x) => x.cc === c)),
  );
  protected readonly flags = computed(() => this.cc().map(flag).join(' '));
  protected readonly range = computed(() => Math.round(rangeKm(this.tank(), this.plan().cfg.l100)));
  protected readonly answer = computed(() => {
    const f = this.found();
    return f && bestStops(this.line(), f.list, this.tank(), this.plan().cfg.l100);
  });
  protected readonly rows = computed(() => (this.answer()?.stops ?? []).map((s) => this.row(s)));
  protected readonly avg = computed(() => this.litre(this.answer()?.avg ?? 0));

  constructor() {
    effect(() => {
      const f = this.found();
      if (f && f.route !== this.plan().route) this.found.set(null);
    });
  }

  protected async look(): Promise<void> {
    const route = this.plan().route;
    this.busy.set(true);
    this.err.set('');
    try {
      const list = await this.prices.along(this.line().pts, this.cc());
      if (list.length) this.found.set({ route, list });
      else this.err.set('pl.fuel.none');
    } catch (e) {
      this.err.set(errKey(e, 'pl.fuel.fail'));
    }
    this.busy.set(false);
  }
  protected setLitres(l: number): void {
    this.keep({ ...this.tank(), l });
  }
  protected setSize(v: string): void {
    const size = Math.round(parseNum(v) ?? 0);
    if (size > 0 && size <= TANK_MAX) this.keep({ size, l: Math.min(this.tank().l, size) });
  }

  private row(s: Stop) {
    const f = this.f;
    return {
      id: s.g.join(),
      name: [s.name, s.town].filter(Boolean).join(', '),
      flag: flag(s.cc),
      price: this.litre(s.p),
      way: f.t('pl.fuel.way', { km: Math.round(s.km), d: n1(f, s.detour) }),
      gain:
        s.gain >= WORTH_EUR
          ? f.t('pl.fuel.gain', { eur: formatEur(s.gain, f.locale), l: Math.round(s.fill) })
          : '',
      url: pointUrl(this.nav.app(), s.g),
    };
  }
  /** pumps show three digits */
  private litre(p: number): string {
    return (
      p.toLocaleString(this.f.locale, {
        minimumFractionDigits: LITRE_DIGITS,
        maximumFractionDigits: LITRE_DIGITS,
      }) + ' €'
    );
  }
  private keep(t: Tank): void {
    this.tank.set(t);
    this.ls.set(KEYS.fuel, JSON.stringify(t));
  }
  private saved(): Tank {
    try {
      const t = JSON.parse(this.ls.get(KEYS.fuel) ?? '') as Tank;
      return t.size > 0 && t.l >= 0 ? t : TANK;
    } catch {
      return TANK; /* nothing kept yet */
    }
  }
}
