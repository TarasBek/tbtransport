/* A block of a printed document: a small grey label and lines below it (the first one bold). */
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'tb-doc-block',
  template: `
    <div class="lb">{{ label() }}</div>
    @for (x of shown(); track $index; let first = $first) {
      <div [class.b]="first && !plain()">{{ x }}</div>
    }
  `,
  styles: `
    :host {
      display: block;
      margin: 0 0 var(--sp-2);
      white-space: pre-line;
    }
    .lb {
      color: var(--mute);
      font-size: var(--fs-xs);
      font-weight: var(--fw-heavy);
      text-transform: uppercase;
    }
    .b {
      font-weight: var(--fw-heavy);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocBlock {
  readonly label = input.required<string>();
  readonly lines = input.required<readonly (string | null | undefined | false)[]>();
  readonly plain = input(false);
  protected readonly shown = computed(() =>
    this.lines().filter((x): x is string => !!x && !!String(x).trim()),
  );
}
