import { TestBed } from '@angular/core/testing';
import { Suggest } from './suggest';

test('a suggestion is picked by its number; without items the note shows', async () => {
  const f = TestBed.createComponent(Suggest);
  f.componentRef.setInput('items', [{ title: 'Linz', sub: 'AT' }, { title: 'Wels' }]);
  f.componentRef.setInput('listId', 'l1');
  const got: number[] = [];
  f.componentInstance.picked.subscribe((i) => got.push(i));
  await f.whenStable();
  const el = f.nativeElement as HTMLElement;
  el.querySelectorAll('li')[1].dispatchEvent(new Event('pointerdown'));
  expect(got).toEqual([1]);
  f.componentRef.setInput('items', []);
  f.componentRef.setInput('note', 'searching');
  await f.whenStable();
  expect(el.querySelector('.note')?.textContent).toBe('searching');
});
