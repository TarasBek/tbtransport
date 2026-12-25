/* The form of one part (new or edited). Keeps its own copy; reports it on save. */
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { I18n } from '../../../core/i18n';
import { type Part } from '../../../core/parts-store';
import { Button } from '../../../shared/button/button';
import { Card } from '../../../shared/card/card';
import { Field } from '../../../shared/field/field';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { PART_CATS } from './part-cats';

type Key = Exclude<keyof Part, 'id' | 'by' | 'cat'>;
interface Input {
  k: Key;
  type: string;
  ph: string;
  mode?: string;
}
/** the text fields in order, two per row where they pair */
const ROWS: Input[][] = [
  [{ k: 'name', type: 'text', ph: '' }],
  [{ k: 'model', type: 'text', ph: 'Bosch 0 986 494 xxx' }],
  [
    { k: 'oe', type: 'text', ph: '' },
    { k: 'spec', type: 'text', ph: '5W-30, 4,8 l …' },
  ],
  [
    { k: 'shop', type: 'text', ph: 'ATU, Autodoc …' },
    { k: 'price', type: 'text', ph: '64,90', mode: 'decimal' },
  ],
  [
    { k: 'date', type: 'date', ph: '' },
    { k: 'km', type: 'text', ph: '123456', mode: 'numeric' },
  ],
  [{ k: 'url', type: 'url', ph: 'https://…' }],
];

@Component({
  selector: 'tb-part-form',
  templateUrl: './part-form.html',
  styleUrl: './part-form.css',
  imports: [Card, Field, Button, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PartForm {
  private readonly i18n = inject(I18n);
  readonly part = input.required<Part>();
  readonly save = output<Part>();
  readonly cancelled = output<void>();
  protected readonly d = linkedSignal(() => this.part());
  protected readonly rows = ROWS;
  protected readonly cats = computed(() =>
    PART_CATS.map(([v, icon]) => ({ v, label: icon + ' ' + this.i18n.t('parts.cat.' + v) })),
  );

  protected set(k: keyof Part, v: string): void {
    this.d.update((p) => ({ ...p, [k]: v }));
  }
}
