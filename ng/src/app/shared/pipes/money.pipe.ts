/* {{ 84.5 | eur }} → «84,50 €», {{ 1234 | eur0 }} → «1 234 €», in the user's way of writing numbers. */
import { Pipe, inject, type PipeTransform } from '@angular/core';
import { I18n } from '../../core/i18n';
import { formatEur, formatEur0, formatNum } from '../../lib/money';

@Pipe({ name: 'eur' })
export class EurPipe implements PipeTransform {
  private readonly locale = inject(I18n).locale;
  transform(v: number): string {
    return formatEur(v, this.locale);
  }
}

@Pipe({ name: 'eur0' })
export class Eur0Pipe implements PipeTransform {
  private readonly locale = inject(I18n).locale;
  transform(v: number): string {
    return formatEur0(v, this.locale);
  }
}

@Pipe({ name: 'num' })
export class NumPipe implements PipeTransform {
  private readonly locale = inject(I18n).locale;
  transform(v: number, decimals = 0): string {
    return formatNum(v, decimals, this.locale);
  }
}
