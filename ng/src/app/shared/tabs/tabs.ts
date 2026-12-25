/* The bottom menu. An item opens a new screen (route) or, until that screen moves, the old page (href). */
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon, type IconName } from '../icon/icon';

export interface TabItem {
  id: string;
  label: string;
  icon: IconName;
  route?: string;
  href?: string;
}

@Component({
  selector: 'tb-tabs',
  templateUrl: './tabs.html',
  styleUrl: './tabs.css',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Tabs {
  readonly items = input.required<readonly TabItem[]>();
  readonly active = input<string>('');
}
