/* 🚚 The cadence that is going on: which day, the profit so far and «finish»; without one the «start» button.
   Finishing opens its analytics. */
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Cadences } from '../../../core/cadences';
import { daysBetween } from '../../../lib/cadence';
import { todayIso } from '../../../lib/dates';
import { Button } from '../../../shared/button/button';
import { TPipe } from '../../../shared/pipes/t.pipe';
import { CadenceForm } from './cadence-form';
import { CadenceSums } from './cadence-sums';

@Component({
  selector: 'tb-cadence-card',
  templateUrl: './cadence-card.html',
  styleUrl: './cadence-card.css',
  imports: [RouterLink, Button, CadenceForm, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadenceCard {
  private readonly router = inject(Router);
  private readonly sums = inject(CadenceSums);
  protected readonly cadences = inject(Cadences);
  /** a link to the list of all cadences (not on that list itself) */
  readonly listLink = input(true);
  protected readonly asking = signal(false);
  protected readonly now = computed(() => {
    const c = this.cadences.open();
    return (
      c && {
        c,
        day: daysBetween(c.from, todayIso()),
        label: this.cadences.label(c),
        ...this.sums.of(c),
      }
    );
  });

  protected async done(): Promise<void> {
    this.asking.set(false);
    /* after «start» the newest one is open; after «finish» its result is what the driver wants to see */
    if (!this.cadences.open())
      await this.router.navigate(['/cabinet/analytics'], {
        queryParams: { c: this.cadences.all()[0]?.id },
      });
  }
}
