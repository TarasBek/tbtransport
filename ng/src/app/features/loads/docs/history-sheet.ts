/* 🕓 The history of a load in a sheet: what happened and when. */
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { I18n } from '../../../core/i18n';
import { historyLine, type HistoryEvent } from '../../../lib/load-history';
import { formatEur0 } from '../../../lib/money';
import { Sheet } from '../../../shared/sheet/sheet';
import { TPipe } from '../../../shared/pipes/t.pipe';

const HM = 16;

@Component({
  selector: 'tb-history-sheet',
  imports: [Sheet, TPipe],
  template: `
    <tb-sheet [heading]="'🕓 ' + ('docs.history' | t)" (closed)="closed.emit()">
      <p class="sub">{{ route() }}</p>
      @for (x of lines(); track $index) {
        <div class="hi">
          <span aria-hidden="true">{{ x.icon }}</span>
          <div>
            {{ x.key | t }}{{ x.tail }}
            @if (x.me) {
              <small>({{ 'docs.you' | t }})</small>
            }
            <small>{{ x.at }}</small>
          </div>
        </div>
      } @empty {
        <p class="sub">{{ 'docs.noHistory' | t }}</p>
      }
    </tb-sheet>
  `,
  styles: `
    .sub {
      margin: 0 0 var(--sp-2);
      color: var(--mute);
      font-size: var(--fs-s);
    }
    .hi {
      display: flex;
      gap: var(--sp-2);
      padding: var(--sp-2) 0;
      border-bottom: 1px solid var(--line);
      font-size: var(--fs-s);
    }
    .hi small {
      display: block;
      color: var(--mute);
      font-size: var(--fs-xs);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HistorySheet {
  readonly events = input.required<HistoryEvent[]>();
  readonly route = input('');
  readonly closed = output<void>();
  private readonly i18n = inject(I18n);
  protected readonly lines = computed(() =>
    this.events().map((x) => {
      const [icon, key, tail] = historyLine(x, (n) => formatEur0(n, this.i18n.locale));
      return { icon, key, tail, me: !!x.me, at: String(x.at).replace('T', ' ').slice(0, HM) };
    }),
  );
}
