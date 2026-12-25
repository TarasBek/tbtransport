import { TestBed } from '@angular/core/testing';
import { Button } from './button';

test('a button reports presses and stays quiet while busy', async () => {
  const f = TestBed.createComponent(Button);
  const pressed = vi.fn();
  f.componentInstance.pressed.subscribe(pressed);
  await f.whenStable();
  const el = f.nativeElement as HTMLElement;
  el.querySelector('button')?.click();
  expect(pressed).toHaveBeenCalledTimes(1);
  f.componentRef.setInput('busy', true);
  await f.whenStable();
  expect(el.querySelector('button')?.disabled).toBe(true);
  expect(el.querySelector('.spin')).toBeTruthy();
});
