import { TestBed } from '@angular/core/testing';
import { StatTiles } from './stat-tiles';

test('tiles show value and label', async () => {
  const f = TestBed.createComponent(StatTiles);
  f.componentRef.setInput('tiles', [
    { value: '115 €', label: 'Brutto' },
    { value: '98 €', label: 'Netto' },
  ]);
  await f.whenStable();
  expect((f.nativeElement as HTMLElement).textContent?.replace(/\s+/g, '')).toBe(
    '115€Brutto98€Netto',
  );
});
