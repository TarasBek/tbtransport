import { TestBed } from '@angular/core/testing';
import { DialogHost } from './dialog-host';
import { Dialogs } from './dialogs';

const opts = { title: 'Delete?', ok: 'Delete', cancel: 'Cancel', danger: true };

test('confirm opens a window and answers with the pressed button', async () => {
  const f = TestBed.createComponent(DialogHost);
  const dialogs = TestBed.inject(Dialogs);
  const answer = dialogs.confirm(opts);
  await f.whenStable();
  const el = f.nativeElement as HTMLElement;
  expect(el.querySelector('h3')?.textContent).toBe('Delete?');
  el.querySelector<HTMLButtonElement>('.yes')?.click();
  expect(await answer).toBe(true);
  await f.whenStable();
  expect(el.querySelector('[role=dialog]')).toBeNull();
});

test('a tap outside cancels', async () => {
  const f = TestBed.createComponent(DialogHost);
  const answer = TestBed.inject(Dialogs).confirm(opts);
  await f.whenStable();
  (f.nativeElement as HTMLElement).querySelector<HTMLElement>('.veil')?.click();
  expect(await answer).toBe(false);
});
