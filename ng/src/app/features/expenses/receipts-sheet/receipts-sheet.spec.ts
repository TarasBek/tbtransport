import { TestBed } from '@angular/core/testing';
import { Dialogs } from '../../../shared/dialog/dialogs';
import { toExpense } from '../expense.model';
import { ReceiptsService } from '../receipts.service';
import { ReceiptsSheet } from './receipts-sheet';

const file = { id: 'gd:1', type: 'image/jpeg', name: 'Receipt' };

async function open(service: Partial<ReceiptsService>): Promise<HTMLElement> {
  TestBed.configureTestingModule({ providers: [{ provide: ReceiptsService, useValue: service }] });
  const f = TestBed.createComponent(ReceiptsSheet);
  f.componentRef.setInput(
    'expense',
    toExpense('e1', { date: '2026-12-20', cat: 'Diesel', amount: 10, files: [file] }),
  );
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

test('a receipt can be removed after confirming', async () => {
  const service = { remove: vi.fn(async () => undefined) };
  const el = await open(service);
  expect(el.querySelector('.name')?.textContent).toContain('Receipt');
  el.querySelector<HTMLButtonElement>('tb-button button')?.click();
  TestBed.inject(Dialogs).current()?.answer(true);
  await new Promise((r) => setTimeout(r, 0));
  expect(service.remove).toHaveBeenCalled();
});
