/* 🚚 The user's cadences (work periods): the list, the open one, start / finish / change. Records live next to
   the trips and expenses (docs, ns «kadenz»), so they work offline and go into the backup like everything else. */
import { Injectable, type Signal, computed, inject, signal } from '@angular/core';
import { type Cadence, type Days, cadenceLabel, cadenceProblem, toCadences } from '../lib/cadence';
import { dayOf, monthsOf, todayIso } from '../lib/dates';
import { DocsStore } from './docs-store';
import { I18n } from './i18n';

const NS = 'kadenz';
const BASE36 = 36;
/** a cadence in a filter list is «k:<id>», a month «2026-12» */
const PREFIX = 'k:';

@Injectable({ providedIn: 'root' })
export class Cadences {
  private readonly store = inject(DocsStore);
  private readonly i18n = inject(I18n);
  private readonly rows = this.store.list(NS).rows;
  private readonly records = [
    this.store.list('fahrtenbuch').rows,
    this.store.list('ausgaben').rows,
  ];

  readonly loaded = computed(() => this.rows() !== null);
  /** newest first */
  readonly all = computed(() => toCadences(this.rows() ?? []));
  readonly open = computed(() => this.all().find((c) => !c.to) ?? null);
  /** the newest day with a trip or an expense (a trip may be written down for tomorrow) */
  private readonly lastRecord = computed(() =>
    this.records
      .flatMap((r) => r() ?? [])
      .map((r) => dayOf(String((r.data as { date?: unknown } | null)?.date ?? '')))
      .reduce((a, b) => (b > a ? b : a), ''),
  );

  label(c: Days): string {
    return cadenceLabel(c, this.i18n.t('cad.now'));
  }

  /** first and last day; an open one lasts till today, or till the newest record when that is later */
  span(c: Cadence): { a: string; b: string } {
    const today = todayIso(),
      last = this.lastRecord();
    return { a: c.from, b: c.to || (last > today ? last : today) };
  }

  /** saves a new (no id) or changed one; a translation key when the dates are wrong, '' when saved */
  async save(d: Days, id?: string): Promise<string> {
    const wrong = cadenceProblem(
      d,
      this.all().filter((c) => c.id !== id),
      todayIso(),
    );
    if (wrong) return wrong;
    await this.store.put(NS, id ?? 'k' + Date.now().toString(BASE36), { from: d.from, to: d.to });
    return '';
  }

  remove(id: string): Promise<void> {
    return this.store.remove(NS, id);
  }
}

interface PeriodOption {
  value: string;
  label: string;
}
export interface PeriodFilter<T> {
  value: Signal<string>;
  cadences: Signal<PeriodOption[]>;
  months: Signal<string[]>;
  shown: Signal<T[]>;
  set(v: string): void;
}

/** the filter above a journal: a cadence, a month or everything. Until the user picks, the open cadence.
    Call it while a component is being created (it uses inject) */
export function periodFilter<T extends { date: string }>(
  rows: Signal<readonly T[] | null>,
): PeriodFilter<T> {
  const cadences = inject(Cadences),
    picked = signal<string | null>(null);
  const value = computed(() => {
    const p = picked(),
      open = cadences.open();
    const gone = p?.startsWith(PREFIX) && !cadences.all().some((c) => PREFIX + c.id === p);
    return p === null || gone ? (open ? PREFIX + open.id : '') : p;
  });
  const shown = computed(() => {
    const v = value(),
      all = rows() ?? [];
    const c = cadences.all().find((x) => PREFIX + x.id === v);
    if (!c) return all.filter((x) => x.date.startsWith(v));
    const { a, b } = cadences.span(c);
    return all.filter((x) => dayOf(x.date) >= a && dayOf(x.date) <= b);
  });
  return {
    value,
    shown,
    cadences: computed(() =>
      cadences.all().map((c) => ({ value: PREFIX + c.id, label: cadences.label(c) })),
    ),
    months: computed(() => monthsOf(rows() ?? [])),
    set: (v) => picked.set(v),
  };
}
