/* 📊 Sums of the shown expenses: Brutto, Netto, Vorsteuer, diesel litres and price, consumption, per category. */
import { netOf } from '../../lib/expenses';
import { consumption } from '../../lib/km';
import { monthOf } from '../../lib/dates';
import { FUEL, type Expense } from './expense.model';

export interface Summary {
  count: number;
  gross: number;
  net: number;
  liters: number;
  fuelEur: number;
  /** € per litre of diesel, null without litres */
  perLiter: number | null;
  /** l/100 km from diesel stops with odometer, null when there are fewer than two */
  consumption: number | null;
  /** [category, sum], biggest first */
  byCat: [string, number][];
}

export function summarize(rows: readonly Expense[]): Summary {
  let gross = 0,
    net = 0,
    liters = 0,
    fuelEur = 0;
  const cats = new Map<string, number>();
  for (const x of rows) {
    gross += x.amount;
    net += netOf(x);
    if (x.cat === FUEL) {
      liters += x.liters;
      fuelEur += x.amount;
    }
    cats.set(x.cat, (cats.get(x.cat) ?? 0) + x.amount);
  }
  return {
    count: rows.length,
    gross,
    net,
    liters,
    fuelEur,
    perLiter: liters ? fuelEur / liters : null,
    consumption: consumption(rows.filter((x) => x.cat === FUEL)),
    byCat: [...cats].sort((a, b) => b[1] - a[1]),
  };
}

/** months that have expenses, newest first («2026-12») */
export const monthsOf = (rows: readonly Expense[]): string[] =>
  [...new Set(rows.map((x) => monthOf(x.date)))].sort().reverse();
