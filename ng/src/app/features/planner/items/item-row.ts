/* One paid stretch: name, km, how the price is made, price; avoid / drive the toll road, «I already have the vignette»,
   the detour found, and where to pay. */
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TPipe } from '../../../shared/pipes/t.pipe';

export interface BuyLink {
  before: string;
  url?: string;
  text?: string;
  after?: string;
  bad?: boolean;
}
export interface ItemView {
  id: string;
  cc: string;
  vig: boolean;
  title: string;
  sub: string;
  price: string;
  /** the vignette is already there: the price struck through */
  struck: boolean;
  avoided: boolean;
  covered: string;
  own: boolean;
  /** detour line: null, pending, error key, or the found detour */
  det: { pending: true } | { err: string } | { text: string; ok: boolean } | null;
  buy: BuyLink[];
}

@Component({
  selector: 'tb-pl-item',
  imports: [TPipe],
  templateUrl: './item-row.html',
  styleUrl: './item-row.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ItemRow {
  readonly v = input.required<ItemView>();
  readonly flip = output<void>();
  readonly owned = output<boolean>();

  protected pending(d: ItemView['det']): boolean {
    return !!d && 'pending' in d;
  }
  protected errOf(d: ItemView['det']): string {
    return d && 'err' in d ? d.err : '';
  }
  protected found(d: ItemView['det']): { text: string; ok: boolean } | null {
    return d && 'text' in d ? d : null;
  }
}
