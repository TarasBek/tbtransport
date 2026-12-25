import { blankDraft } from './expense.model';
import { pickCountry, pickType, setFrom, setTo } from './vignette';

const d = { ...blankDraft('Maut/Vignette'), date: '2026-12-20' };

test('choosing a country takes the longest type and counts the end from the expense date', () => {
  const a = pickCountry(d, 'AT');
  expect(a.vigT).toBe('y');
  expect(a.vigFrom).toBe('2026-12-20');
  expect(a.vigTo).toBe('2028-01-31');
});

test('type and start date recount the end; a hand-typed end stays', () => {
  const a = pickType(pickCountry(d, 'AT'), 'd10');
  expect(a.vigTo).toBe('2026-12-29');
  const b = setTo(a, '2027-01-05');
  expect(b.vigManual).toBe(true);
  expect(setFrom(b, '2026-12-22').vigTo).toBe('2027-01-05');
  expect(setTo(b, '').vigTo).toBe('2026-12-29');
});

test('«not a vignette» clears everything', () => {
  expect(pickCountry(pickCountry(d, 'CZ'), '')).toMatchObject({ vigC: '', vigT: '', vigTo: '' });
});
