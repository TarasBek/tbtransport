/* The translator the planner's text functions use (lib/planner/notes). */
import { Injectable, inject } from '@angular/core';
import { I18n } from '../../core/i18n';
import { type Fmt } from '../../lib/planner/notes';

@Injectable()
export class PlannerText {
  private readonly i18n = inject(I18n);
  readonly f: Fmt = { t: (k, p) => this.i18n.t(k, p), locale: this.i18n.locale };
}
