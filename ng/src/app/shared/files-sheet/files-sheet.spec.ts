import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { DocFiles, type FilesOf } from '../../core/doc-files';
import { Dialogs } from '../dialog/dialogs';
import { FilesSheet } from './files-sheet';

const file = { id: 'gd:1', type: 'image/jpeg', name: 'Receipt' };
const of: FilesOf = { ns: 'ausgaben', id: 'e1', key: 'files', kind: 'beleg', name: () => 'x.jpg' };

async function open(service: Partial<DocFiles>): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    providers: [{ provide: DocFiles, useValue: { list: () => signal([file])(), ...service } }],
  });
  const f = TestBed.createComponent(FilesSheet);
  f.componentRef.setInput('of', of);
  f.componentRef.setInput('heading', 'Receipts');
  await f.whenStable();
  return f.nativeElement as HTMLElement;
}

test('adding without a connected Drive asks to connect it first', async () => {
  const service = {
    connected: vi.fn(async () => false),
    add: vi.fn(),
    connectUrl: vi.fn(async () => 'https://accounts.google.com/x'),
  };
  const el = await open(service);
  const box = el.querySelector('input[type=file]') as HTMLInputElement;
  Object.defineProperty(box, 'files', { value: [new File(['x'], 'r.jpg')], configurable: true });
  box.dispatchEvent(new Event('change'));
  await new Promise((r) => setTimeout(r, 0));
  expect(TestBed.inject(Dialogs).current()?.title).toBe('receipts.connectTitle');
  expect(service.add).not.toHaveBeenCalled();
});

test('a file can be removed after confirming', async () => {
  const service = { remove: vi.fn(async () => undefined) };
  const el = await open(service);
  expect(el.querySelector('.name')?.textContent).toContain('Receipt');
  el.querySelector<HTMLButtonElement>('tb-button button')?.click();
  TestBed.inject(Dialogs).current()?.answer(true);
  await new Promise((r) => setTimeout(r, 0));
  expect(service.remove).toHaveBeenCalledWith(of, file);
});
