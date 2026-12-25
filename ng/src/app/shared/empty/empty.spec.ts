import { TestBed } from '@angular/core/testing';
import { Empty } from './empty';

test('an error line is announced', async () => {
  const f = TestBed.createComponent(Empty);
  f.componentRef.setInput('text', 'No internet');
  f.componentRef.setInput('kind', 'error');
  await f.whenStable();
  expect((f.nativeElement as HTMLElement).querySelector('[role=alert]')?.textContent?.trim()).toBe(
    'No internet',
  );
});
