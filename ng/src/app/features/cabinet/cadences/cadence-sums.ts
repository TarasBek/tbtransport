/* Money of one cadence for the card and the list: trips, km, earned, spent, profit – the same sums as in Analytics. */
import { Injectable, computed, inject } from '@angular/core';
import { Cadences } from '../../../core/cadences';
import { DocsStore } from '../../../core/docs-store';
import { I18n } from '../../../core/i18n';
import { analyticsData, sum } from '../../../lib/analytics';
import { type Cadence, daysBetween } from '../../../lib/cadence';
import { formatEur0, formatNum } from '../../../lib/money';

interface CadenceMoney {
  days: number;
  trips: number;
  km: string;
  earn: string;
  cost: string;
  profit: string;
  perDay: string;
  good: boolean;
}

@Injectable({ providedIn: 'root' })
export class CadenceSums {
  private readonly cadences = inject(Cadences);
  private readonly locale = inject(I18n).locale;
  private readonly trips = inject(DocsStore).list('fahrtenbuch').rows;
  private readonly exps = inject(DocsStore).list('ausgaben').rows;
  private readonly data = computed(() => analyticsData(this.trips() ?? [], this.exps() ?? []));

  of(c: Cadence): CadenceMoney {
    const { a, b } = this.cadences.span(c),
      s = sum(this.data(), a, b),
      days = daysBetween(a, b);
    return {
      days,
      trips: s.trips.length,
      km: formatNum(Math.round(s.km), 0, this.locale),
      earn: this.eur(s.earn),
      cost: this.eur(s.cost),
      profit: this.eur(s.profit),
      perDay: this.eur(s.profit / days),
      good: s.profit >= 0,
    };
  }

  private eur(n: number): string {
    return (n < 0 ? '−' : '') + formatEur0(Math.abs(n), this.locale);
  }
}
