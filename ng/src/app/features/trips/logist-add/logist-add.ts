/* One line in the «my logists» panel: a name and the button that adds it. */
import { ChangeDetectionStrategy, Component, output, signal } from '@angular/core';
import { Button } from '../../../shared/button/button';
import { Field } from '../../../shared/field/field';
import { TPipe } from '../../../shared/pipes/t.pipe';

@Component({
  selector: 'tb-logist-add',
  templateUrl: './logist-add.html',
  styleUrl: './logist-add.css',
  imports: [Button, Field, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LogistAdd {
  readonly add = output<string>();
  protected readonly name = signal('');

  protected send(): void {
    const n = this.name().trim();
    if (!n) return;
    this.name.set('');
    this.add.emit(n);
  }
}
