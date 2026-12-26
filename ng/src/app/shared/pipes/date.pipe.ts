/* {{ '2026-12-25' | tbDate }} → «25.12.» (day.month), {{ '2026-12' | tbDate: 'month' }} → «December 2026»,
   {{ '2026-12-28' | tbDate: 'day' }} → «Mo, 28 Dec», 'wdm' → «Mo, 28.12.», 'stamp' (a full ISO time) → «28.12., 14:30». */
import { Pipe, inject, type PipeTransform } from '@angular/core';
import { I18n } from '../../core/i18n';
import { fromIso } from '../../lib/dates';

type Style = 'dm' | 'month' | 'full' | 'day' | 'wdm' | 'stamp';
const OPTIONS: Record<Style, Intl.DateTimeFormatOptions> = {
  dm: { day: '2-digit', month: '2-digit' },
  month: { month: 'long', year: 'numeric' },
  full: { day: '2-digit', month: '2-digit', year: 'numeric' },
  /** «Mo, 28 Dec» – a loading day */
  day: { weekday: 'short', day: 'numeric', month: 'short' },
  /** «Mo, 28.12.» – the logists' page */
  wdm: { weekday: 'short', day: '2-digit', month: '2-digit' },
  /** «28.12., 14:30» – when something was saved (a full time stamp, not a day) */
  stamp: { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' },
};

@Pipe({ name: 'tbDate' })
export class TbDatePipe implements PipeTransform {
  private readonly locale = inject(I18n).locale;
  transform(iso: string, style: Style = 'dm'): string {
    if (!iso) return '';
    const d = style === 'stamp' ? new Date(iso) : fromIso(iso);
    return new Intl.DateTimeFormat(this.locale, OPTIONS[style]).format(d);
  }
}
