/* 🛣 «Is this a vignette?»: country, type, valid from / to, and a hint how «to» is counted. */
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { VIG, VIGK, vigLen } from '../../../lib/expenses';
import { I18n } from '../../../core/i18n';
import { Chips, type Chip } from '../../../shared/chips/chips';
import { Field } from '../../../shared/field/field';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { type Draft } from '../expense.model';
import { pickCountry, pickType, setFrom, setTo } from '../vignette';

/** «AT» → 🇦🇹: each letter becomes its «regional indicator» symbol */
const REGIONAL_A = 0x1f1e6,
  LETTER_A = 65;
const flag = (cc: string): string =>
  cc.replace(/[A-Z]/g, (ch) => String.fromCodePoint(REGIONAL_A + ch.charCodeAt(0) - LETTER_A));

@Component({
  selector: 'tb-vignette-box',
  templateUrl: './vignette-box.html',
  styleUrl: './vignette-box.css',
  imports: [Chips, Field, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VignetteBox {
  private readonly i18n = inject(I18n);
  readonly draft = input.required<Draft>();
  readonly changed = output<Partial<Draft>>();

  protected readonly countries = computed<Chip[]>(() => [
    { value: '', label: this.i18n.t('vignette.no') },
    ...VIGK.map((cc) => ({
      value: cc,
      label: flag(cc) + ' ' + this.i18n.t('vignette.country.' + cc),
    })),
  ]);
  protected readonly types = computed<Chip[]>(() =>
    (VIG[this.draft().vigC] ?? []).map((t) => ({
      value: t[0],
      label: this.i18n.t('vignette.len.' + vigLen(t)),
    })),
  );

  protected country(cc: string): void {
    this.changed.emit(pickCountry(this.draft(), cc));
  }
  protected type(t: string): void {
    this.changed.emit(pickType(this.draft(), t));
  }
  protected from(v: string): void {
    this.changed.emit(setFrom(this.draft(), v));
  }
  protected to(v: string): void {
    this.changed.emit(setTo(this.draft(), v));
  }
}
