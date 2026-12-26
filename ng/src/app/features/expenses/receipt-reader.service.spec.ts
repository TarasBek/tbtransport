import { TestBed } from '@angular/core/testing';
import { type OcrLine } from '../../lib/receipt';
import { Ocr } from '../../platform/ocr';
import { Photos } from '../../platform/photo';
import { Scanner } from '../../platform/scanner';
import { ReceiptReader } from './receipt-reader.service';

const photo = new File(['x'], 'receipt.jpg');

/** the reader with a phone that recognises `texts` one after another; `turns`: how the photo was turned for each retry */
function setup(texts: (string | OcrLine[])[]) {
  const turns: number[] = [];
  let i = 0;
  const answer = () => {
    const t = texts[i++];
    if (t === undefined) throw new Error('no more text');
    return typeof t === 'string' ? { text: t, lines: [] } : { text: '', lines: t };
  };
  TestBed.configureTestingModule({
    providers: [
      { provide: Ocr, useValue: { available: true, read: async () => answer() } },
      { provide: Scanner, useValue: { available: false } },
      {
        provide: Photos,
        useValue: {
          shrink: async (b: Blob) => b,
          toDataUrl: async () => 'data:',
          forReading: async (b: Blob, n: number) => (turns.push(n), b),
        },
      },
    ],
  });
  return { reader: TestBed.inject(ReceiptReader), turns };
}

const GOOD = 'OMV\n24.12.2025\nDiesel 40,00 l\nSumme 60,00';

test('a good photo is read once', async () => {
  const { reader, turns } = setup([GOOD]);
  const r = await reader.read(photo);
  expect(r?.receipt).toMatchObject({ amount: '60,00', date: '2025-12-24' });
  expect(r?.found).toBe(4);
  expect(turns).toEqual([]);
});

test('a pale photo is read again with more contrast, the first reading stays', async () => {
  const { reader, turns } = setup(['OMV\nSumme 60,00', 'OMW\n24.12.2025\nSumme 50,00']);
  const r = await reader.read(photo);
  expect(r?.receipt).toMatchObject({ amount: '60,00', date: '2025-12-24', vendor: 'OMV' });
  expect(turns).toEqual([0]);
});

test('a photo lying on its side is turned', async () => {
  const tall = ['Summe 60,00', '24.12.2025', 'Diesel'].map((t, n) => ({
    t,
    x: n * 30,
    y: 0,
    w: 20,
    h: 200,
  }));
  const { reader, turns } = setup([tall, '###', GOOD]);
  expect((await reader.read(photo))?.receipt.amount).toBe('60,00');
  expect(turns).toEqual([1, 3]);
});

test('a failed second try keeps what was read', async () => {
  const { reader } = setup(['OMV\nSumme 60,00']);
  expect((await reader.read(photo))?.receipt.amount).toBe('60,00');
});
