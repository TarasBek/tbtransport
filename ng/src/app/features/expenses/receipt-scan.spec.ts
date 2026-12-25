import { blankDraft } from './expense.model';
import { applyReceipt, receiptFileName } from './receipt-scan';

test('a fuel receipt fills the form', () => {
  const { draft, foreign } = applyReceipt(
    blankDraft('Parken'),
    {
      cat: 'Diesel',
      amount: '86,78',
      date: '2026-12-24',
      liters: '52,31',
      vat: '20',
      vendor: 'OMV',
    },
    false,
  );
  expect(draft).toMatchObject({
    cat: 'Diesel',
    amount: '86,78',
    date: '2026-12-24',
    liters: '52,31',
    vat: '20',
    vendor: 'OMV',
    vr: true,
  });
  expect(foreign).toBe(null);
});

test('an odd VAT rate and a foreign currency go into the note', () => {
  const { draft, foreign } = applyReceipt(
    blankDraft(),
    { amount: '120,00', vat: '8,1', cur: 'CHF' },
    false,
  );
  expect(draft.note).toBe('USt 8,1 % · 120,00 CHF');
  expect(foreign).toBe('CHF');
});

test('Drive file names are English and safe', () => {
  expect(
    receiptFileName(
      { date: '2026-12-20', cat: 'Diesel', vendor: 'OMV/Wien', amount: 84.5 },
      1,
      false,
    ),
  ).toBe('2026-12-20 Diesel OMV Wien 84.50 EUR 1.jpg');
});
