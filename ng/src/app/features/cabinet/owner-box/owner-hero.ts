/* 👑 «App analytics» – a card under the user's own analytics, only for the owner (as in the old app). */
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TPipe } from '../../../shared/pipes/t.pipe';

@Component({
  selector: 'tb-owner-hero',
  imports: [RouterLink, TPipe],
  templateUrl: './owner-hero.html',
  styleUrl: '../home/cabinet.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OwnerHero {
  readonly users = input<{ users: number; act1: number } | null>(null);
}
