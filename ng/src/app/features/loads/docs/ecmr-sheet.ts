/* ✍️ e-CMR of a load: who signed (where and on whose phone), a QR or link for the one who has not, the document. */
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { type EcmrSigs } from '../../../core/loads-store';
import { distanceKm } from '../../../lib/km';
import { type Load } from '../../../lib/loads.model';
import { Button } from '../../../shared/button/button';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { Qr } from '../../../shared/qr/qr';
import { Sheet } from '../../../shared/sheet/sheet';

export type Role = 'sender' | 'receiver';
const ON_PLACE_KM = 3;
const HM = 16;

@Component({
  selector: 'tb-ecmr-sheet',
  imports: [Button, Qr, Sheet, TPipe],
  templateUrl: './ecmr-sheet.html',
  styleUrl: './ecmr-sheet.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EcmrSheet {
  readonly load = input.required<Load>();
  readonly sigs = input.required<EcmrSigs>();
  /** a sign link shown as QR */
  /** only the driver hands out sign links */
  readonly canAsk = input(true);
  readonly qr = input<{ role: Role; url: string } | null>(null);
  readonly closed = output<void>();
  readonly showQr = output<Role>();
  readonly send = output<Role>();
  readonly open = output<void>();
  protected readonly onPlace = ON_PLACE_KM;
  protected readonly rows = computed(() =>
    (['sender', 'receiver'] as const).map((role) => {
      const x = this.sigs()[role],
        l = this.load(),
        place: [number, number] =
          role === 'sender' ? [l.from_lat, l.from_lng] : [l.to_lat, l.to_lng];
      return {
        role,
        x,
        km: x?.signed && x.geo ? Math.round(distanceKm([x.geo.lat, x.geo.lng], place)) : null,
        at: String(x?.signed ?? '')
          .replace('T', ' ')
          .slice(0, HM),
      };
    }),
  );
  protected readonly any = computed(
    () => !!(this.sigs().sender?.signed || this.sigs().receiver?.signed),
  );
}
