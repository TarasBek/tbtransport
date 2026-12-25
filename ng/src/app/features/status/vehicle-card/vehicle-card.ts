/* The van, the firm and the contact as logists see them. Firm data and phone come from the profile when there is one. */
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { type Firm, type StatusState, type Vehicle } from '../../../lib/status';
import { Field } from '../../../shared/field/field';
import { TPipe } from '../../../shared/pipes/t.pipe';

export const LANGS_SPOKEN = [
  'DE',
  'EN',
  'UA',
  'RU',
  'PL',
  'IT',
  'FR',
  'CZ',
  'SK',
  'HU',
  'RO',
  'HR',
];
type VKey = keyof Vehicle;
const SIZES: VKey[][] = [
  ['payload', 'volume'],
  ['length', 'width', 'height'],
  ['between', 'pallets'],
  ['rearW', 'rearH'],
  ['sideW', 'sideH'],
];
const FIRM: (keyof Firm)[] = ['name', 'addr', 'uid', 'cmr'];

@Component({
  selector: 'tb-vehicle-card',
  templateUrl: './vehicle-card.html',
  styleUrl: './vehicle-card.css',
  imports: [Field, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VehicleCard {
  readonly d = input.required<StatusState>();
  /** the profile fills firm and phone: then they are shown, not edited here */
  readonly fromProfile = input(false);
  readonly changed = output<Partial<StatusState>>();
  protected readonly sizes = SIZES;
  protected readonly firmKeys = FIRM;
  protected readonly langs = LANGS_SPOKEN;

  protected vehicle(k: VKey, v: string): void {
    this.changed.emit({ vehicle: { ...this.d().vehicle, [k]: v } });
  }

  protected firm(k: keyof Firm, v: string): void {
    this.changed.emit({ firm: { ...this.d().firm, [k]: v } });
  }

  protected speak(code: string): void {
    const s = this.d().speaks;
    this.changed.emit({ speaks: s.includes(code) ? s.filter((x) => x !== code) : [...s, code] });
  }
}
