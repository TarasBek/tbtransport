/* 🧮 Trip calculator (only the driver sees it): km by TomTom, diesel, € per km, verdict. Remembers consumption,
   diesel price and the own rate on this phone (tb_calc, as the old page). */
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Cities } from '../../../core/cities';
import { I18n } from '../../../core/i18n';
import { Routing } from '../../../core/routing';
import { KEYS, LocalSettings } from '../../../core/storage';
import { positionOf } from '../../../lib/cities';
import { distanceKm } from '../../../lib/km';
import { formatEur0, formatNum, parseNum } from '../../../lib/money';
import { ROAD_FACTOR } from '../../../lib/trip';
import { Button } from '../../../shared/button/button';
import { Card } from '../../../shared/card/card';
import { Field } from '../../../shared/field/field';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { TownField } from '../../../shared/town-field/town-field';
import { calc } from './calc';

interface Saved {
  cons?: string;
  diesel?: string;
  rate?: string;
}

@Component({
  selector: 'tb-trip-calc',
  templateUrl: './trip-calc.html',
  styleUrl: './trip-calc.css',
  imports: [Card, Field, Button, TPipe, TownField],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TripCalc {
  private readonly routing = inject(Routing);
  private readonly cities = inject(Cities);
  private readonly i18n = inject(I18n);
  private readonly settings = inject(LocalSettings);
  private readonly saved = JSON.parse(this.settings.get(KEYS.calc) ?? '{}') as Saved;
  protected readonly from = signal('');
  protected readonly to = signal('');
  protected readonly km = signal('');
  protected readonly offer = signal('');
  protected readonly cons = signal(this.saved.cons ?? '7,0');
  protected readonly diesel = signal(this.saved.diesel ?? '');
  protected readonly rate = signal(this.saved.rate ?? '');
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  /** typed km, or straight line × 1.25 between known towns */
  private readonly distance = computed(() => {
    const typed = parseNum(this.km());
    if (typed) return { km: Math.round(typed), exact: true };
    const a = positionOf(this.cities.list(), this.from()),
      b = positionOf(this.cities.list(), this.to());
    return a && b ? { km: Math.round(distanceKm(a, b) * ROAD_FACTOR), exact: false } : null;
  });

  protected readonly rows = computed(() => {
    const d = this.distance(),
      loc = this.i18n.locale,
      t = this.i18n.t.bind(this.i18n),
      eur = (v: number): string => formatEur0(v, loc);
    if (!d) return [];
    const r = calc({
      km: d.km,
      offer: parseNum(this.offer()),
      rate: parseNum(this.rate()),
      cons: parseNum(this.cons()),
      diesel: parseNum(this.diesel()),
    });
    const out: [string, string][] = [
      [t(d.exact ? 'status.calc.distance' : 'status.calc.distanceGuess'), d.km + ' km'],
    ];
    if (r.liters !== null)
      out.push([
        t('cat.Diesel'),
        Math.round(r.liters) + ' l' + (r.fuel !== null ? ' ≈ ' + eur(r.fuel) : ''),
      ]);
    if (r.perKm !== null) out.push([t('status.calc.perKm'), formatNum(r.perKm, 2, loc) + ' €/km']);
    if (r.left !== null) out.push([t('status.calc.left'), eur(r.left)]);
    if (r.byRate !== null) out.push([t('status.calc.byRate'), eur(r.byRate)]);
    return out;
  });

  protected readonly verdict = computed(() => {
    const d = this.distance();
    if (!d) return null;
    const r = calc({
      km: d.km,
      offer: parseNum(this.offer()),
      rate: parseNum(this.rate()),
      cons: null,
      diesel: null,
    });
    return r.verdict
      ? { ok: r.verdict === 'ok', diff: formatEur0(r.diff, this.i18n.locale) }
      : null;
  });

  protected keep(k: 'cons' | 'diesel' | 'rate', v: string): void {
    this[k].set(v);
    this.settings.set(
      KEYS.calc,
      JSON.stringify({ cons: this.cons(), diesel: this.diesel(), rate: this.rate() }),
    );
  }

  protected async countKm(): Promise<void> {
    if (!this.from() || !this.to()) return this.error.set('status.calc.needBoth');
    this.busy.set(true);
    this.error.set('');
    try {
      const r = await this.routing.route([
        { city: this.from(), street: '', pos: null },
        { city: this.to(), street: '', pos: null },
      ]);
      this.km.set(String(r.km));
    } catch {
      this.error.set('trips.km.failed');
    } finally {
      this.busy.set(false);
    }
  }
}
