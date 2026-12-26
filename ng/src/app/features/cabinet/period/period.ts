/* The period of Analytics and of the Excel export: a cadence, a month, a quarter, a year or own dates, and the steps
   ‹ › between them. While a cadence is open, it is the first choice. */
import { type Signal, computed, inject, signal } from '@angular/core';
import { Cadences } from '../../../core/cadences';
import { I18n } from '../../../core/i18n';
import { type Mode, type Range, previous, range } from '../../../lib/analytics';
import { type Cadence } from '../../../lib/cadence';
import { type Chip } from '../../../shared/chips/chips';
import { periodLabel } from './labels';

const MODES = ['k', 'm', 'q', 'y', 'c'] as const;

export interface Period {
  mode: Signal<Mode>;
  modes: Signal<Chip[]>;
  range: Signal<Range>;
  /** the period before, for the ↑ ↓ comparison; null when there is none */
  before: Signal<{ a: string; b: string } | null>;
  label: Signal<string>;
  older: Signal<boolean>;
  newer: Signal<boolean>;
  setMode(v: string): void;
  step(by: number): void;
  setFrom(v: string): void;
  setTo(v: string): void;
}

/** the place in the list (newest first) `off` steps away from the cadence `id`, or from the newest one */
function stepFrom(all: readonly Cadence[], id: string | null, off: number): number {
  const start = all.findIndex((c) => c.id === id);
  return Math.min(Math.max(0, Math.max(0, start) - off), all.length - 1);
}

/** `cadence`: the id of the one to open first. Call it while a component is being created (it uses inject) */
export function createPeriod(cadence?: string | null): Period {
  const i18n = inject(I18n),
    cadences = inject(Cadences);
  const picked = signal<Mode | null>(cadence ? 'k' : null),
    first = signal(cadence ?? null),
    off = signal(0),
    from = signal(''),
    to = signal('');
  const mode = computed<Mode>(() => {
    const m = picked() ?? (cadences.open() ? 'k' : 'm');
    return m === 'k' && !cadences.all().length ? 'm' : m;
  });
  /** which cadence is shown: 0 the newest */
  const at = computed(() => stepFrom(cadences.all(), first(), off()));
  const shown = computed<Range>(() => {
    const m = mode();
    if (m !== 'k') return range(m, off(), from(), to());
    return { ...cadences.span(cadences.all()[at()]), mode: m, year: 0, month: 0, quarter: 0 };
  });
  return {
    mode,
    range: shown,
    modes: computed(() =>
      MODES.filter((v) => v !== 'k' || cadences.all().length).map((v) => ({
        value: v,
        label: i18n.t('ana.mode.' + v),
      })),
    ),
    before: computed(() => {
      if (mode() !== 'k') return previous(shown());
      const c = cadences.all()[at() + 1];
      return c ? cadences.span(c) : null;
    }),
    label: computed(() =>
      mode() === 'k' ? cadences.label(cadences.all()[at()]) : periodLabel(shown(), i18n),
    ),
    older: computed(() => mode() !== 'k' || at() < cadences.all().length - 1),
    newer: computed(() => (mode() === 'k' ? at() > 0 : off() < 0)),
    setMode: (v) => {
      picked.set(v as Mode);
      first.set(null);
      off.set(0);
    },
    step: (by) => off.set(off() + by),
    setFrom: (v) => from.set(v),
    setTo: (v) => to.set(v),
  };
}
