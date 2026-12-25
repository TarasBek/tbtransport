/* A photo over the whole screen; a tap or the back button closes it. */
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
  selector: 'tb-lightbox',
  templateUrl: './lightbox.html',
  styleUrl: './lightbox.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Lightbox {
  readonly src = input.required<string>();
  readonly alt = input('');
  readonly closed = output<void>();

  constructor() {
    const off = inject(BackButton).onBack(() => (this.closed.emit(), true));
    inject(DestroyRef).onDestroy(off);
  }
}
