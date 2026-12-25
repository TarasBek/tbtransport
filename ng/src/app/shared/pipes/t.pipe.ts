/* {{ 'expenses.title' | t }} – the text of a key in the user's language. */
import { Pipe, inject, type PipeTransform } from '@angular/core';
import { I18n, type Params } from '../../core/i18n';

@Pipe({ name: 't', pure: false /* re-reads the words once they are loaded */ })
export class TPipe implements PipeTransform {
  private readonly i18n = inject(I18n);
  transform(key: string, params?: Params): string {
    return this.i18n.t(key, params);
  }
}
