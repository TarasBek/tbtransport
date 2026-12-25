/* 📦 What is carried and what vehicle it needs: cargo, weight, pieces, packing, size, body, temperature, needs. */
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { type LoadForm } from '../../../lib/load-form';
import { ldm } from '../../../lib/loads';
import { parseNum } from '../../../lib/money';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { BODIES, PACKS, REQS } from '../load-labels';

const EURO_L = '120',
  EURO_W = '80';

@Component({
  selector: 'tb-cargo-fields',
  imports: [TPipe],
  templateUrl: './cargo-fields.html',
  styleUrls: ['./form.css', './cargo-fields.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CargoFields {
  readonly v = input.required<LoadForm>();
  readonly bad = input('');
  readonly changed = output<Partial<LoadForm>>();
  protected readonly packs = PACKS;
  protected readonly bodies = BODIES;
  protected readonly reqs = REQS;
  protected readonly dims = ['l', 'w', 'h'] as const;
  protected readonly ldm = computed(() => {
    const v = this.v();
    return ldm({ qty: parseNum(v.qty) ?? 0, l: parseNum(v.l) ?? 0, w: parseNum(v.w) ?? 0 });
  });

  protected set(k: keyof LoadForm, val: string): void {
    this.changed.emit({ [k]: val });
  }
  protected setPack(p: string): void {
    this.changed.emit(p === 'euro' ? { pack: p, l: EURO_L, w: EURO_W } : { pack: p });
  }
  protected toggle(r: string): void {
    const req = this.v().req;
    this.changed.emit({ req: req.includes(r) ? req.filter((x) => x !== r) : [...req, r] });
  }
}
