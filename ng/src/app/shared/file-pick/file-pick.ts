/* A button that opens the phone's camera / gallery / files and reports the chosen files. */
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  booleanAttribute,
  input,
  output,
  viewChild,
} from '@angular/core';
import { Button, type ButtonKind } from '../button/button';

@Component({
  selector: 'tb-file-pick',
  templateUrl: './file-pick.html',
  styleUrl: './file-pick.css',
  imports: [Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilePick {
  readonly accept = input('image/*,application/pdf');
  readonly multiple = input(false, { transform: booleanAttribute });
  readonly kind = input<ButtonKind>('secondary');
  readonly wide = input(false, { transform: booleanAttribute });
  readonly busy = input(false, { transform: booleanAttribute });
  readonly picked = output<File[]>();
  private readonly box = viewChild.required<ElementRef<HTMLInputElement>>('box');

  /** also callable from outside (a parent can open the picker without a click on this button) */
  open(): void {
    this.box().nativeElement.click();
  }

  protected chosen(): void {
    const el = this.box().nativeElement;
    const files = Array.from(el.files ?? []);
    el.value = ''; /* the same file can be chosen again */
    if (files.length) this.picked.emit(files);
  }
}
