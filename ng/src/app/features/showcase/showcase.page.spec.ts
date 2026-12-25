import { TestBed } from '@angular/core/testing';
import { Theme } from '../../core/theme';
import { ShowcasePage } from './showcase.page';

test('the showcase shows every component and switches the theme', async () => {
  const f = TestBed.createComponent(ShowcasePage);
  await f.whenStable();
  const el = f.nativeElement as HTMLElement;
  for (const tag of [
    'tb-button',
    'tb-field',
    'tb-chips',
    'tb-stat-tiles',
    'tb-bar-chart',
    'tb-list-row',
    'tb-empty',
    'tb-icon',
  ]) {
    expect(el.querySelector(tag), tag).toBeTruthy();
  }
  Array.from(el.querySelectorAll<HTMLButtonElement>('[role=radio]'))
    .find((b) => b.textContent?.includes('theme.dark'))
    ?.click();
  expect(TestBed.inject(Theme).pref()).toBe('dark');
  expect(document.documentElement.dataset['theme']).toBe('dark');
});
