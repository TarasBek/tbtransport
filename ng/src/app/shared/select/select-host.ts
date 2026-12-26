/* Every dropdown of the app opens in the app's own panel instead of the phone's grey list. Screens keep writing a plain
   <select>: this host (once, in the app shell) catches the tap, shows the options in <tb-sheet> and gives the choice
   back to the <select>, which then sends its usual «change». */
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  signal,
  viewChild,
} from '@angular/core';
import { Sheet } from '../sheet/sheet';
import { selectItems, selectName, type SelectItem } from './select-list';

interface OpenSelect {
  box: HTMLSelectElement;
  name: string;
  items: SelectItem[];
  chosen: number;
}
const OPEN_KEYS = ['Enter', ' ', 'ArrowDown', 'ArrowUp'];

@Component({
  selector: 'tb-select-host',
  templateUrl: './select-host.html',
  styleUrl: './select-host.css',
  imports: [Sheet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:mousedown)': 'hold($event)',
    '(document:click)': 'tap($event)',
    '(document:keydown)': 'key($event)',
  },
})
export class SelectHost {
  protected readonly open = signal<OpenSelect | null>(null);
  private readonly current = viewChild<ElementRef<HTMLButtonElement>>('current');

  constructor() {
    /* the list starts at the chosen option */
    effect(() => this.current()?.nativeElement.focus());
  }

  /** the browser opens its own list on mousedown (also after a touch) */
  protected hold(e: Event): void {
    if (selectOf(e)) e.preventDefault();
  }

  protected tap(e: Event): void {
    const box = selectOf(e);
    if (box) this.show(box);
  }

  protected key(e: KeyboardEvent): void {
    const box = selectOf(e);
    if (!box || !OPEN_KEYS.includes(e.key)) return;
    e.preventDefault();
    this.show(box);
  }

  protected pick(index: number): void {
    const box = this.open()?.box;
    this.close();
    if (!box || box.selectedIndex === index) return;
    box.selectedIndex = index;
    box.dispatchEvent(new Event('change', { bubbles: true }));
  }

  protected close(): void {
    this.open()?.box.focus();
    this.open.set(null);
  }

  private show(box: HTMLSelectElement): void {
    this.open.set({
      box,
      name: selectName(box),
      items: selectItems(box),
      chosen: box.selectedIndex,
    });
  }
}

function selectOf(e: Event): HTMLSelectElement | null {
  const box = e.target instanceof Element ? e.target.closest('select') : null;
  return box && !box.disabled && !box.multiple ? box : null;
}
