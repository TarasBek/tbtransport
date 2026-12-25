/* The numbers above the journal: tiles, the diesel line and the bars per category. Only draws. */
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { formatEur0, formatNum } from '../../../lib/money';
import { I18n } from '../../../core/i18n';
import { BarChart, type Bar } from '../../../shared/bar-chart/bar-chart';
import { StatTiles, type Tile } from '../../../shared/stat-tiles/stat-tiles';
import { catIcon } from '../expense.model';
import { type Summary } from '../summary';

@Component({
  selector: 'tb-expense-summary',
  templateUrl: './expense-summary.html',
  styleUrl: './expense-summary.css',
  imports: [StatTiles, BarChart],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpenseSummary {
  private readonly i18n = inject(I18n);
  readonly summary = input.required<Summary>();

  protected readonly tiles = computed<Tile[]>(() => {
    const s = this.summary(),
      eur = (n: number): string => formatEur0(n, this.i18n.locale);
    return [
      { value: eur(s.gross), label: 'Brutto' },
      { value: eur(s.net), label: 'Netto' },
      { value: eur(s.gross - s.net), label: 'Vorsteuer' },
      {
        value: s.perLiter === null ? '–' : formatNum(s.perLiter, 2, this.i18n.locale),
        label: this.i18n.t('expenses.sum.fuelPrice'),
      },
    ];
  });
  protected readonly diesel = computed(() => {
    const s = this.summary(),
      loc = this.i18n.locale;
    if (!s.liters) return '';
    const line = this.i18n.t('expenses.sum.diesel', {
      liters: Math.round(s.liters),
      sum: formatEur0(s.fuelEur, loc),
    });
    return s.consumption === null
      ? line
      : line +
          ' · ' +
          this.i18n.t('expenses.sum.consumption', { value: formatNum(s.consumption, 1, loc) });
  });
  protected readonly bars = computed<Bar[]>(() =>
    this.summary().byCat.map(([cat, sum]) => ({
      label: catIcon(cat) + ' ' + this.i18n.t('cat.' + cat),
      value: sum,
      text: formatEur0(sum, this.i18n.locale),
    })),
  );
}
