/* One firm to check: name, UID and what the EU check said, address, insurance (drivers), contact, loads. */
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { type FirmCheck } from '../../lib/owner.model';
import { Button } from '../../shared/button/button';
import { TPipe } from '../../shared/pipes/t.pipe';

const NOTES = ['rename', 'no_vat', 'no_name', 'down', 'used', 'non_eu', 'vies', 'owner'];

@Component({
  selector: 'tb-firm-card',
  imports: [Button, TPipe],
  templateUrl: './firm-card.html',
  styleUrl: './owner.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FirmCard {
  readonly x = input.required<FirmCheck>();
  readonly decided = output<boolean>();
  /** translation key of what the check said */
  protected readonly note = computed(() => {
    const x = this.x();
    if (x.status === 'blocked') return 'own.fc.blocked';
    if (x.status === 'pending') return 'own.fc.pending';
    return x.note && NOTES.includes(x.note) ? 'own.fc.n.' + x.note : '';
  });
  protected readonly address = computed(() => {
    const x = this.x(),
      f = x.firm ?? {};
    return x.address || [f.addr, f.zip, f.city, f.country].filter(Boolean).join(', ');
  });
}
