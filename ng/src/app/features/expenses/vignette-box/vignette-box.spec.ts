import { TestBed } from '@angular/core/testing';
import { blankDraft, type Draft } from '../expense.model';
import { VignetteBox } from './vignette-box';

test('picking a country reports the filled-in vignette', async () => {
  const f = TestBed.createComponent(VignetteBox);
  f.componentRef.setInput('draft', { ...blankDraft('Maut/Vignette'), date: '2026-12-20' });
  const seen: Partial<Draft>[] = [];
  f.componentInstance.changed.subscribe((p) => seen.push(p));
  await f.whenStable();
  const at = Array.from((f.nativeElement as HTMLElement).querySelectorAll('button')).find((b) =>
    b.textContent?.includes('vignette.country.AT'),
  );
  at?.click();
  expect(seen[0]).toMatchObject({ vigC: 'AT', vigT: 'y', vigTo: '2028-01-31' });
});

test('picking a type reports the new end date', async () => {
  const f = TestBed.createComponent(VignetteBox);
  f.componentRef.setInput('draft', {
    ...blankDraft('Maut/Vignette'),
    date: '2026-12-20',
    vigC: 'AT',
    vigT: 'y',
    vigFrom: '2026-12-20',
    vigTo: '2028-01-31',
  });
  const seen: Partial<Draft>[] = [];
  f.componentInstance.changed.subscribe((p) => seen.push(p));
  await f.whenStable();
  const d10 = Array.from((f.nativeElement as HTMLElement).querySelectorAll('button')).find((b) =>
    b.textContent?.includes('vignette.len.d10'),
  );
  d10?.click();
  expect(seen[0]).toMatchObject({ vigT: 'd10', vigTo: '2026-12-29' });
});
