import { TestBed } from '@angular/core/testing';
import { Lightbox } from './lightbox';

test('the photo closes on a tap', async () => {
  const f = TestBed.createComponent(Lightbox);
  f.componentRef.setInput('src', 'blob:x');
  const closed = vi.fn();
  f.componentInstance.closed.subscribe(closed);
  await f.whenStable();
  (f.nativeElement as HTMLElement).querySelector('button')?.click();
  expect(closed).toHaveBeenCalled();
});
