/* The transport order on screen – the same content as its PDF. */
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { type OrderDoc } from '../../../lib/docs.model';
import { dmy, money, party, placeLines } from '../../../lib/pdf';
import { DocBlock } from './doc-block';

@Component({
  selector: 'tb-order-view',
  imports: [DocBlock],
  templateUrl: './order-view.html',
  styleUrl: './doc.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderView {
  readonly doc = input.required<OrderDoc>();
  protected readonly dmy = dmy;
  protected readonly money = money;
  protected readonly party = party;
  protected readonly place = placeLines;
  protected readonly stops = computed(() =>
    (this.doc().stops ?? []).map(
      (x) =>
        (x.type === 'l' ? 'Beladung / Loading: ' : 'Entladung / Unloading: ') +
        [
          x.label,
          x.addr && x.addr !== x.label ? x.addr : '',
          dmy(x.date) + (x.time ? ', ' + x.time : ''),
        ]
          .filter(Boolean)
          .join(' · '),
    ),
  );
  protected readonly terms = [
    'Für die Beförderung gilt das CMR-Übereinkommen. / The carriage is subject to the CMR Convention.',
    'Umladen, Beiladen oder Weitergabe an Dritte nur mit Zustimmung des Auftraggebers. / No reloading, groupage or subcontracting without the client’s consent.',
    'Änderungen und Wartezeiten werden über die App oder schriftlich vereinbart. / Changes and waiting times are agreed in the app or in writing.',
    'Der Frachtführer bestätigt eine gültige CMR-Versicherung. / The carrier confirms valid CMR insurance.',
  ];
}
