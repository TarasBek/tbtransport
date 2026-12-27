/* 👑 Three more tiles for the owner: firms to check, ideas and errors of users (with counts, red when waiting). */
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TPipe } from '../../../shared/pipes/t.pipe';

@Component({
  selector: 'tb-owner-tiles',
  imports: [RouterLink, TPipe],
  templateUrl: './owner-tiles.html',
  styleUrl: '../home/cabinet.page.css',
  host: { class: 'contents' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OwnerTiles {
  readonly ideas = input(0);
  readonly firms = input(0);
  readonly errors = input(0);
}
