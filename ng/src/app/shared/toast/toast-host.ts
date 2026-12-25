/* Shows the short messages of core/toasts at the bottom, above the menu. */
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Toasts } from '../../core/toasts';
import { TPipe } from '../pipes/t.pipe';

@Component({
  selector: 'tb-toast-host',
  templateUrl: './toast-host.html',
  styleUrl: './toast-host.css',
  imports: [TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastHost {
  protected readonly toasts = inject(Toasts);
}
