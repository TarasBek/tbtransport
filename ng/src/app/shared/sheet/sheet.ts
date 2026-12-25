/* A panel that slides up from the bottom (lists of files, choices). A tap outside, Escape or the phone's back button closes it. */
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  output,
} from '@angular/core';
import { BackButton } from '../../platform/back-button';

@Component({
  selector: 'tb-sheet',
  templateUrl: './sheet.html',
  styleUrl: './sheet.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Sheet {
  readonly heading = input.required<string>();
  readonly closed = output<void>();

  constructor() {
    const off = inject(BackButton).onBack(() => (this.closed.emit(), true));
    inject(DestroyRef).onDestroy(off);
  }

  protected outside(e: MouseEvent): void {
    if (e.target === e.currentTarget) this.closed.emit();
  }
}
