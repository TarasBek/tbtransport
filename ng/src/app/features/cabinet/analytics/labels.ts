/* Names of a period («December 2026», «Q4 2026») and the ↑ ↓ change against the period before. */
import { type I18n } from '../../../core/i18n';
import { dmy } from '../../../lib/dates';
import { type Range } from '../../../lib/analytics';

export function periodLabel(r: Range, i18n: I18n): string {
  if (r.mode === 'm') {
    const t = new Intl.DateTimeFormat(i18n.locale, { month: 'long', year: 'numeric' }).format(
      new Date(r.year, r.month, 1),
    );
    return t[0].toUpperCase() + t.slice(1);
  }
  if (r.mode === 'q') return i18n.t('ana.quarter', { q: r.quarter, y: r.year });
  if (r.mode === 'y') return i18n.t('ana.year', { y: r.year });
  return dmy(r.a) + ' – ' + dmy(r.b);
}

export interface Change {
  pct: number;
  good: boolean;
}

/** percent against before; `cost`: for costs a rise is bad */
export function change(cur: number, old: number, cost = false): Change | null {
  if (!old) return null;
  const pct = Math.round(((cur - old) / Math.abs(old)) * 100);
  return { pct, good: cost ? pct <= 0 : pct >= 0 };
}
