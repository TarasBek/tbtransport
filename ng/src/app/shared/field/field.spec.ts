import { TestBed } from '@angular/core/testing';
import { Field } from './field';

test('a field shows its label and prefers the error over the hint', async () => {
  const f = TestBed.createComponent(Field);
  f.componentRef.setInput('label', 'Date');
  f.componentRef.setInput('hint', 'any day');
  await f.whenStable();
  const el = f.nativeElement as HTMLElement;
  expect(el.querySelector('.tb-field-label')?.textContent).toBe('Date');
  expect(el.querySelector('.tb-field-hint')?.textContent).toBe('any day');
  f.componentRef.setInput('error', 'missing');
  await f.whenStable();
  expect(el.querySelector('.tb-field-hint')).toBeNull();
  expect(el.querySelector('[role=alert]')?.textContent).toBe('missing');
});
