import { TestBed } from '@angular/core/testing';
import { Chips } from './chips';

test('chips mark the chosen one and report a new choice', async () => {
  const f = TestBed.createComponent(Chips);
  f.componentRef.setInput('options', [
    { value: 'a', label: 'A' },
    { value: 'b', label: 'B', icon: '⛽' },
  ]);
  f.componentRef.setInput('value', 'a');
  const picked = vi.fn();
  f.componentInstance.valueChange.subscribe(picked);
  await f.whenStable();
  const b = (f.nativeElement as HTMLElement).querySelectorAll('button');
  expect(b[0].getAttribute('aria-checked')).toBe('true');
  b[1].click();
  expect(picked).toHaveBeenCalledWith('b');
});
