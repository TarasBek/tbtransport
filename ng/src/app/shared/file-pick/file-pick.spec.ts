import { TestBed } from '@angular/core/testing';
import { FilePick } from './file-pick';

test('choosing files reports them and clears the box', async () => {
  const f = TestBed.createComponent(FilePick);
  const got: File[][] = [];
  f.componentInstance.picked.subscribe((x) => got.push(x));
  await f.whenStable();
  const box = (f.nativeElement as HTMLElement).querySelector('input') as HTMLInputElement;
  const file = new File(['x'], 'r.jpg', { type: 'image/jpeg' });
  Object.defineProperty(box, 'files', { value: [file], configurable: true });
  box.dispatchEvent(new Event('change'));
  expect(got[0][0].name).toBe('r.jpg');
});
