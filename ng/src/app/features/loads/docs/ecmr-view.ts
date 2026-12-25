/* The e-CMR on screen: parties, goods and both signatures (drawn strokes, who, when, where). */
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { type EcmrDoc, type Signature } from '../../../lib/docs.model';
import { dmy, party, placeLines } from '../../../lib/pdf';
import { DocBlock } from './doc-block';

const GPS_DIGITS = 4;

@Component({
  selector: 'tb-ecmr-view',
  imports: [NgTemplateOutlet, DocBlock],
  templateUrl: './ecmr-view.html',
  styleUrls: ['./doc.css', './ecmr-view.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EcmrView {
  readonly doc = input.required<EcmrDoc>();
  protected readonly dmy = dmy;
  protected readonly party = party;
  protected readonly place = (x: EcmrDoc['from']): ReturnType<typeof placeLines> =>
    placeLines(x, false);

  protected carrier(): ReturnType<typeof party> {
    const d = this.doc();
    return party(d.driver).concat(
      d.vehicle ? ['Fahrzeug: ' + d.vehicle] : [],
      d.drv ? ['Fahrer: ' + d.drv] : [],
    );
  }
  /** the drawn strokes as one SVG path in the 1000 × 400 box */
  protected path(s: Signature): string {
    return (s.strokes ?? [])
      .map((q) => q.map((pt, i) => (i ? 'L' : 'M') + pt[0] + ',' + pt[1]).join(''))
      .join('');
  }
  protected lines(s: Signature): string[] {
    return [
      (s.name ?? '') + (s.company ? ', ' + s.company : ''),
      s.contact ?? '',
      s.signed
        ? new Date(s.signed).toLocaleString('de-AT', { dateStyle: 'short', timeStyle: 'short' })
        : '',
      s.geo
        ? 'GPS ' +
          Number(s.geo.lat).toFixed(GPS_DIGITS) +
          ', ' +
          Number(s.geo.lng).toFixed(GPS_DIGITS) +
          (s.dist != null ? ' · ' + s.dist + ' km' : '')
        : 'GPS: –',
      s.same_device
        ? '⚠️ Auf dem Telefon des Fahrers / on the driver’s phone'
        : 'Eigenes Gerät / own device',
      s.remarks ? 'Vorbehalte / Reservations: ' + s.remarks : '',
    ];
  }
}
