/* {{ '2026-12-25' | tbDate }} → «25.12.» (day.month), {{ '2026-12' | tbDate: 'month' }} → «December 2026»,
   {{ '2026-12-28' | tbDate: 'day' }} → «Mo, 28 Dec». */
import { Pipe, inject, type PipeTransform } from '@angular/core';
import { I18n } from '../../core/i18n';
import { fromIso } from '../../lib/dates';

type Style = 'dm' | 'month' | 'full' | 'day';
const OPTIONS: Record<Style, Intl.DateTimeFormatOptions> = {
  dm: { day: '2-digit', month: '2-digit' },
  month: { month: 'long', year: 'numeric' },
  full: { day: '2-digit', month: '2-digit', year: 'numeric' },
  /** «Mo, 28 Dec» – a loading day */
  day: { weekday: 'short', day: 'numeric', month: 'short' },
};

@Pipe({ name: 'tbDate' })
export class TbDatePipe implements PipeTransform {
  private readonly locale = inject(I18n).locale;
  transform(iso: string, style: Style = 'dm'): string {
    return iso ? new Intl.DateTimeFormat(this.locale, OPTIONS[style]).format(fromIso(iso)) : '';
  }
}
