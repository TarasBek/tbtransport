/* The title of a screen with a small grey line under it; anything put inside goes to the right (a link, a button). */
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'tb-page-header',
  templateUrl: './page-header.html',
  styleUrl: './page-header.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageHeader {
  readonly heading = input.required<string>();
  readonly sub = input<string>();
}
