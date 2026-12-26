/* Choosing the period: the kinds as buttons, then ‹ name › or two dates. Used by Analytics and the Excel export. */
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Chips } from '../../../shared/chips/chips';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { type Period } from './period';

@Component({
  selector: 'tb-period-bar',
  templateUrl: './period-bar.html',
  styleUrl: './period-bar.css',
  imports: [Chips, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PeriodBar {
  readonly period = input.required<Period>();
}
