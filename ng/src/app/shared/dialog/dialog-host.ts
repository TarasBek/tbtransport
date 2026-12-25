/* Draws the window that Dialogs.confirm() opened. Escape, a tap outside and the phone's back button cancel. */
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import { BackButton } from '../../platform/back-button';
import { Dialogs } from './dialogs';

@Component({
  selector: 'tb-dialog-host',
  templateUrl: './dialog-host.html',
  styleUrl: './dialog-host.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DialogHost {
  protected readonly d = inject(Dialogs).current;
  private readonly cancelBtn = viewChild<ElementRef<HTMLButtonElement>>('cancel');
  protected readonly box = viewChild<ElementRef<HTMLInputElement>>('box');

  constructor() {
    const back = inject(BackButton);
    effect((onCleanup) => {
      const open = this.d();
      if (!open) return;
      this.cancelBtn()?.nativeElement.focus();
      onCleanup(back.onBack(() => (open.answer(false), true)));
    });
  }

  protected outside(e: MouseEvent): void {
    if (e.target === e.currentTarget) this.d()?.answer(false);
  }
}
